import { createHash } from 'node:crypto';
import { z } from 'zod';
import { AppError } from '../middlewares/errorHandler';

interface StatementRow {
  date: string;
  description: string;
  amount: string;
  type: 'CREDIT' | 'DEBIT';
  importKey: string;
}

const isoDate = z.string().date();

function cells(text: string, separator: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = '';
  let quoted = false;
  let closedQuote = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') value += char;
      else if (text[index + 1] === '"') {
        value += '"';
        index++;
      } else {
        quoted = false;
        closedQuote = true;
      }
    } else if (char === separator || char === '\n') {
      row.push(value.trim());
      value = '';
      closedQuote = false;
      if (char === '\n') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else if (char === '"' && !value && !closedQuote) {
      quoted = true;
    } else {
      if (char === '"' || (closedQuote && char.trim())) throw new AppError('CSV com aspas inválidas.', 400);
      value += char;
    }
  }
  if (quoted) throw new AppError('CSV com aspas sem fechamento.', 400);
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

export function normalized(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function csvRows(text: string) {
  const header = text.split('\n', 1)[0];
  const separator = header.includes(';') ? ';' : header.includes('\t') ? '\t' : ',';
  const [columns = [], ...rows] = cells(text, separator);
  const names = columns.map(normalized);
  const dateIndex = names.findIndex(name => ['data', 'date'].includes(name));
  const descriptionIndex = names.findIndex(name => ['descricao', 'description', 'historico'].includes(name));
  const amountIndex = names.findIndex(name => ['valor', 'amount'].includes(name));
  const idIndex = names.findIndex(name => ['id', 'fitid'].includes(name));
  if ([dateIndex, descriptionIndex, amountIndex].includes(-1)) {
    throw new AppError('O CSV precisa das colunas Data, Descrição e Valor.', 400);
  }
  return rows.map(row => {
    const raw = row[dateIndex] ?? '';
    const date = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    const amount = row[amountIndex] ?? '';
    return {
      date: date ? `${date[3]}-${date[2]}-${date[1]}` : raw,
      description: row[descriptionIndex] ?? '',
      amount: /^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+),\d{1,2}$/.test(amount) ? amount.replace(/\./g, '').replace(',', '.') : amount,
      externalId: row[idIndex],
    };
  });
}

function ofxRows(text: string) {
  const statements = text.match(/<(?:STMTRS|CCSTMTRS)>/gi) ?? [];
  if (statements.length > 1) throw new AppError('Importe um extrato de uma única conta por vez.', 400);
  const currency = text.match(/<CURDEF>\s*([^<\r\n]+)/i)?.[1].trim().toUpperCase();
  if (currency && currency !== 'BRL') throw new AppError('A importação aceita extratos em reais (BRL).', 400);
  const transactions = [...text.matchAll(/<STMTTRN>\s*([\s\S]*?)(?:<\/STMTTRN>)/gi)];
  if (transactions.length !== (text.match(/<STMTTRN>/gi) ?? []).length) {
    throw new AppError('Extrato OFX incompleto.', 400);
  }
  return transactions.map(([, block]) => {
    const field = (tag: string) => block.match(new RegExp(`<${tag}>\\s*([^<\\r\\n]+)`, 'i'))?.[1].trim() ?? '';
    const raw = field('DTPOSTED');
    return {
      date: `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`,
      description: field('NAME') || field('MEMO'),
      amount: field('TRNAMT'),
      externalId: field('FITID'),
    };
  });
}

export function parseStatement(format: 'ofx' | 'csv', content: string): StatementRow[] {
  const text = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  const rows = format === 'ofx' ? ofxRows(text) : csvRows(text);
  if (!rows.length || rows.length > 1000) throw new AppError('O extrato deve ter entre 1 e 1.000 transações.', 400);

  const occurrences = new Map<string, number>();
  return rows.map((row, index) => {
    const description = row.description.trim();
    if (!isoDate.safeParse(row.date).success || !description || description.length > 500 ||
        !/^[+-]?\d{1,13}(\.\d{1,2})?$/.test(row.amount) || Number(row.amount) === 0) {
      throw new AppError(`Transação ${index + 1} inválida. Confira a data, a descrição e o valor.`, 400);
    }
    const value = Number(row.amount);
    const amount = Math.abs(value).toFixed(2);
    const type = value > 0 ? 'CREDIT' : 'DEBIT';
    const signature = JSON.stringify([row.date, normalized(description), type, amount]);
    const occurrence = (occurrences.get(signature) ?? 0) + 1;
    occurrences.set(signature, occurrence);

    const identity = row.externalId ? JSON.stringify([format, row.externalId]) : JSON.stringify([signature, occurrence]);
    return { date: row.date, description, amount, type, importKey: createHash('sha256').update(identity).digest('hex') };
  });
}
