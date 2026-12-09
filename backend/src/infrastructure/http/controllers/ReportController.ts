import { Request, Response } from 'express';
import { PrismaClient } from '../../database/prisma/PrismaClient';
import PDFDocument from 'pdfkit';
import { z } from 'zod';
import { cashFlowClientScope } from '../middlewares/clientAccess';
import { AppError } from '../middlewares/errorHandler';

const prisma = PrismaClient.getInstance();

function formatCurrency(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

const reportQuery = z.object({
  clientId: z.string().min(1),
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),
}).refine(({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate);

type Period = { entradas: number; saidas: number; totalMovimentos: number };

function summarize(
  movements: { date: Date; amount: unknown; type: 'ENTRADA' | 'SAIDA' }[],
  grain: 'day' | 'month',
) {
  const totals: Period = { entradas: 0, saidas: 0, totalMovimentos: 0 };
  const periods = new Map<string, Period>();

  for (const movement of movements) {
    const key = movement.date.toISOString().slice(0, grain === 'day' ? 10 : 7);
    const period = periods.get(key) ?? { entradas: 0, saidas: 0, totalMovimentos: 0 };
    const field = movement.type === 'ENTRADA' ? 'entradas' : 'saidas';
    const cents = Math.round(Number(movement.amount) * 100);
    period[field] += cents;
    totals[field] += cents;
    period.totalMovimentos++;
    totals.totalMovimentos++;
    periods.set(key, period);
  }

  function amounts({ entradas, saidas, totalMovimentos }: Period) {
    return {
      entradas: entradas / 100,
      saidas: saidas / 100,
      saldo: (entradas - saidas) / 100,
      totalMovimentos,
    };
  }

  return {
    summary: amounts(totals),
    series: Array.from(periods, ([period, data]) => ({ period, ...amounts(data) })),
  };
}

async function loadCashFlowReport(req: Request) {
  const range = reportQuery.parse(req.query);
  const { clientId, startDate, endDate } = range;
  const scope = cashFlowClientScope(req.user!);
  const client = await prisma.client.findFirst({
    where: { AND: [{ id: clientId }, scope] },
    select: { name: true, cnpj: true },
  });
  if (!client) throw new AppError('Cliente não encontrado', 404);

  const endExclusive = endDate ? new Date(endDate) : undefined;
  if (endExclusive) endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  const movements = await prisma.cashFlowMovement.findMany({
    where: {
      clientId,
      client: scope,
      date: { gte: startDate ? new Date(startDate) : undefined, lt: endExclusive },
    },
    select: { date: true, type: true, description: true, amount: true },
    orderBy: { date: 'asc' },
  });
  return { client, movements, ...range };
}

const inflowColor = '#376c53';
const outflowColor = '#9b4f51';

function balanceColor(balance: number) {
  if (balance > 0) return inflowColor;
  if (balance < 0) return outflowColor;
  return '#34344e';
}

export class ReportController {
  async cashFlowData(req: Request, res: Response) {
    const { movements, startDate, endDate } = await loadCashFlowReport(req);
    const granularity = startDate && endDate && startDate.slice(0, 7) === endDate.slice(0, 7)
      ? 'day'
      : 'month';
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ granularity, ...summarize(movements, granularity) });
  }

  async cashFlowReport(req: Request, res: Response) {
    const { client, movements, startDate, endDate } = await loadCashFlowReport(req);
    const { summary: { entradas, saidas, saldo, totalMovimentos }, series } = summarize(movements, 'month');
    const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="fluxo-de-caixa.pdf"`);

    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
      info: {
        Title: `Fluxo de Caixa - ${client.name}`,
        Author: 'Orostec Capital',
        Subject: 'Demonstrativo de Fluxo de Caixa',
      },
    });

    doc.pipe(res);

    const pageWidth = doc.page.width - 100;
    const leftMargin = 50;
    let y = 50;

    doc.font('Helvetica-Bold', 20)
      .fillColor('#34344e')
      .text('Orostec Capital', leftMargin, y, { align: 'center' })
      .moveDown(0.3);

    y = doc.y;
    doc.font('Helvetica', 10)
      .fillColor('#666')
      .text('BPO Financeiro', { align: 'center' });

    y = doc.y + 25;

    doc.font('Helvetica-Bold', 18)
      .fillColor('#34344e')
      .text('Demonstrativo de Fluxo de Caixa', leftMargin, y, { align: 'center' });

    y = doc.y + 15;

    doc.moveTo(leftMargin, y)
      .lineTo(leftMargin + pageWidth, y)
      .strokeColor('#89a7b1')
      .stroke();

    y = doc.y + 20;

    const rightEdge = leftMargin + pageWidth;

    function rightAlignText(d: typeof doc, text: string, rowY: number) {
      const w = d.widthOfString(text);
      d.text(text, rightEdge - w, rowY);
    }

    const row1Y = y;
    doc.font('Helvetica-Bold', 11).fillColor('#333')
      .text('Cliente:', leftMargin, row1Y, { continued: true });
    doc.font('Helvetica', 11).fillColor('#555')
      .text(` ${client.name}`);

    doc.font('Helvetica-Bold', 11).fillColor('#333');
    if (client.cnpj) rightAlignText(doc, `CNPJ: ${client.cnpj}`, row1Y);

    y = doc.y + 5;

    const row2Y = y;
    doc.font('Helvetica-Bold', 11).fillColor('#333')
      .text('Período:', leftMargin, row2Y, { continued: true });
    doc.font('Helvetica', 11).fillColor('#555')
      .text(` ${startDate ? formatDate(startDate) : 'Início'} a ${endDate ? formatDate(endDate) : 'Hoje'}`);

    doc.font('Helvetica-Bold', 11).fillColor('#333');
    rightAlignText(doc, `Data do Relatório: ${formatDate(new Date())}`, row2Y);

    y = doc.y + 25;

    doc.roundedRect(leftMargin, y, pageWidth, 70, 4)
      .fillColor('#f2f6f4')
      .fill();

    const cardW = (pageWidth - 30) / 3;
    const cardY = y + 12;

    doc.font('Helvetica', 9).fillColor('#666');
    doc.text('ENTRADAS', leftMargin + 10, cardY, { width: cardW, align: 'center' });
    doc.font('Helvetica-Bold', 14).fillColor(inflowColor);
    doc.text(formatCurrency(entradas), leftMargin + 10, cardY + 14, { width: cardW, align: 'center' });

    doc.font('Helvetica', 9).fillColor('#666');
    doc.text('SAÍDAS', leftMargin + 20 + cardW, cardY, { width: cardW, align: 'center' });
    doc.font('Helvetica-Bold', 14).fillColor(outflowColor);
    doc.text(formatCurrency(saidas), leftMargin + 20 + cardW, cardY + 14, { width: cardW, align: 'center' });

    doc.font('Helvetica', 9).fillColor('#666');
    doc.text('SALDO DO PERÍODO', leftMargin + 40 + cardW * 2, cardY, { width: cardW, align: 'center' });
    doc.font('Helvetica-Bold', 14).fillColor(balanceColor(saldo));
    doc.text(formatCurrency(saldo), leftMargin + 40 + cardW * 2, cardY + 14, { width: cardW, align: 'center' });

    // Add a subtle border around the summary card
    doc.roundedRect(leftMargin, y, pageWidth, 70, 4)
      .lineWidth(1)
      .strokeColor('#89a7b1')
      .stroke();

    y += 82;
    doc.font('Helvetica', 9).fillColor('#555')
      .text(`${totalMovimentos} movimentações no período`, leftMargin, y);
    y = doc.y + 16;

    if (series.length > 0) {
      doc.font('Helvetica-Bold', 13)
        .fillColor('#34344e')
        .text('Evolução Mensal', leftMargin, y);

      y = doc.y + 10;

      const tableTop = y;
      const colX = [leftMargin, leftMargin + 180, leftMargin + 270, leftMargin + pageWidth - 80];

      function monthlyHeader(top: number) {
        doc.roundedRect(leftMargin, top, pageWidth, 18, 3).fillColor('#34344e').fill();
        doc.font('Helvetica-Bold', 9).fillColor('#fff');
        ['Mês', 'Entradas', 'Saídas', 'Saldo'].forEach((title, index) => {
          doc.text(title, colX[index] + 8, top + 4);
        });
      }

      monthlyHeader(tableTop);
      y = tableTop + 18;

      for (const [index, data] of series.entries()) {
        if (y > 735) {
          doc.addPage();
          monthlyHeader(50);
          y = 68;
        }
        const monthSaldo = data.saldo;
        const monthLabel = monthName.format(new Date(`${data.period}-01`));
        const isEven = index % 2 === 0;
        if (isEven) {
          doc.rect(leftMargin, y, pageWidth, 18).fillColor('#f2f6f4').fill();
        }

        doc.rect(leftMargin, y, pageWidth, 18).lineWidth(0.5).strokeColor('#e5e5e5').stroke();

        doc.font('Helvetica', 10).fillColor('#333');
        doc.text(monthLabel, colX[0] + 8, y + 3);
        doc.font('Helvetica', 10).fillColor(inflowColor);
        doc.text(formatCurrency(data.entradas), colX[1] + 8, y + 3);
        doc.font('Helvetica', 10).fillColor(outflowColor);
        doc.text(formatCurrency(data.saidas), colX[2] + 8, y + 3);
        doc.font('Helvetica-Bold', 10).fillColor(balanceColor(monthSaldo));
        doc.text(formatCurrency(monthSaldo), colX[3] + 8, y + 3);

        y += 18;
      }

      y += 25;
    }

    if (movements.length > 0) {
      if (y > 600) {
        doc.addPage();
        y = 50;
      }

      doc.font('Helvetica-Bold', 13)
        .fillColor('#34344e')
        .text('Movimentações Detalhadas', leftMargin, y);

      y = doc.y + 10;

      const detColX = [leftMargin, leftMargin + 70, leftMargin + 220, leftMargin + pageWidth - 100];

      doc.roundedRect(leftMargin, y, pageWidth, 18, 3)
        .fillColor('#34344e')
        .fill();

      doc.font('Helvetica-Bold', 9).fillColor('#fff');
      doc.text('Data', detColX[0] + 6, y + 4);
      doc.text('Tipo', detColX[1] + 6, y + 4);
      doc.text('Descrição', detColX[2] + 6, y + 4);
      doc.text('Valor', detColX[3] + 6, y + 4);

      y += 18;

      for (const [index, m] of movements.entries()) {
        if (y > 735) {
          doc.addPage();
          y = 50;

          doc.roundedRect(leftMargin, y, pageWidth, 18, 3)
            .fillColor('#34344e')
            .fill();

          doc.font('Helvetica-Bold', 9).fillColor('#fff');
          doc.text('Data', detColX[0] + 6, y + 4);
          doc.text('Tipo', detColX[1] + 6, y + 4);
          doc.text('Descrição', detColX[2] + 6, y + 4);
          doc.text('Valor', detColX[3] + 6, y + 4);

          y += 18;
        }

        const isEven = index % 2 === 0;
        if (isEven) {
          doc.rect(leftMargin, y, pageWidth, 18).fillColor('#f2f6f4').fill();
        }

        doc.rect(leftMargin, y, pageWidth, 18).lineWidth(0.5).strokeColor('#e5e5e5').stroke();

        const isEntrada = m.type === 'ENTRADA';

        doc.font('Helvetica', 9).fillColor('#333');
        doc.text(formatDate(m.date), detColX[0] + 6, y + 3);

        doc.font('Helvetica-Bold', 9).fillColor(isEntrada ? inflowColor : outflowColor);
        doc.text(isEntrada ? 'ENTRADA' : 'SAÍDA', detColX[1] + 6, y + 3);

        doc.font('Helvetica', 9).fillColor('#333');
        const desc = m.description.length > 35 ? m.description.slice(0, 35) + '…' : m.description;
        doc.text(desc, detColX[2] + 6, y + 3);

        doc.font('Helvetica-Bold', 9).fillColor(isEntrada ? inflowColor : outflowColor);
        doc.text(formatCurrency(Number(m.amount)), detColX[3] + 6, y + 3);

        y += 18;
      }
    }

    const footerY = doc.page.height - 68;

    doc.moveTo(leftMargin, footerY)
      .lineTo(leftMargin + pageWidth, footerY)
      .strokeColor('#89a7b1')
      .stroke();

    doc.font('Helvetica', 8)
      .fillColor('#999')
      .text(
        `Orostec Capital - BPO Financeiro | Gerado em ${formatDate(new Date())} às ${new Date().toLocaleTimeString('pt-BR')}`,
        leftMargin,
        footerY + 5,
        { align: 'center' }
      );

    doc.end();
  }
}
