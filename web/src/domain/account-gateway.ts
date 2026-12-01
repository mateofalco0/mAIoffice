export interface Account {
  readonly email: string;
}

// What the page needs from the server's account service.
export interface AccountGateway {
  me(): Promise<Account | null>;
  register(email: string, password: string): Promise<Account>;
  login(email: string, password: string): Promise<Account>;
  logout(): Promise<void>;
  createConnectorToken(): Promise<string>;
}
