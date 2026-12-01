export interface Account {
  readonly email: string;
  // True when Office runs on this very computer for one person, so there is nothing to sign in to.
  readonly local: boolean;
}

// What the page needs from the server's account service.
export interface AccountGateway {
  me(): Promise<Account | null>;
  register(email: string, password: string): Promise<Account>;
  login(email: string, password: string): Promise<Account>;
  logout(): Promise<void>;
  createConnectorToken(): Promise<string>;
}
