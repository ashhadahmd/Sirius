export class PortalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PortalError';
  }
}

export class SessionExpiredError extends PortalError {
  constructor() {
    super('Your portal session has expired. Please sign in again.');
    this.name = 'SessionExpiredError';
  }
}

export class SignInError extends PortalError {
  constructor(message: string) {
    super(message);
    this.name = 'SignInError';
  }
}
