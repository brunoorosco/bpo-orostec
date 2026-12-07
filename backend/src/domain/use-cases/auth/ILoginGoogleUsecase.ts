export namespace TLoginGoogleUsecase {
  export interface Params {
    token: string;
  }

  export interface Result {
    user: {
      id: string;
      name: string;
      email: string;
      picture?: string;
      role: string;
    };
  }
}

export interface ILoginGoogleUsecase {
  auth(params: TLoginGoogleUsecase.Params): Promise<TLoginGoogleUsecase.Result>;
}
