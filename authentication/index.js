import session from 'express-session';
import nodemailer from 'nodemailer';
import { createAuthenticationService } from './application-logic/authentication-service.js';
import { createAuthenticationRepository } from './data-access/authentication-repository.js';
import { SqliteSessionStore } from './data-access/sqlite-session-store.js';

function createResetEmailSender({ smtp, applicationUrl }) {
  const ready = Boolean(smtp.host && smtp.port && smtp.user && smtp.password);
  if (!ready) {
    return undefined;
  }

  const transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    requireTLS: smtp.port === 587,
    auth: {
      user: smtp.user,
      pass: smtp.password,
    },
  });
  return ({ email, token }) => {
    const resetUrl = new URL('/reset-password', applicationUrl);
    resetUrl.searchParams.set('token', token);
    return transport.sendMail({
      from: smtp.from || smtp.user,
      to: email,
      subject: 'Hostel Warden Dashboard password reset',
      text: `Use this one-time link within 30 minutes to reset the Warden password:\n\n${resetUrl.toString()}`,
    });
  };
}

function regenerateSession(request) {
  return new Promise((resolve, reject) => {
    request.session.regenerate((error) => error ? reject(error) : resolve());
  });
}

function saveSession(request) {
  return new Promise((resolve, reject) => {
    request.session.save((error) => error ? reject(error) : resolve());
  });
}

// NFR-05: Authentication public server-side interface; routes are registered by the root composition.
export function createAuthentication({
  databasePath,
  sessionSecret,
  initialWarden,
  smtp = {},
  applicationUrl,
  sendResetEmail,
  now,
  makeResetToken,
}) {
  if (typeof sessionSecret !== 'string' || Buffer.byteLength(sessionSecret, 'utf8') < 32) {
    throw new Error('SESSION_SECRET must contain at least 32 bytes. Generate it locally and keep it in .env.');
  }

  const repository = createAuthenticationRepository({ databasePath });
  const resetEmailSender = sendResetEmail || createResetEmailSender({ smtp, applicationUrl });
  let service;
  try {
    service = createAuthenticationService({
      repository,
      initialWarden,
      sendResetEmail: resetEmailSender,
      now,
      makeResetToken,
    });
  } catch (error) {
    repository.close();
    throw error;
  }

  const sessionStore = new SqliteSessionStore(repository.database);
  const sessionMiddleware = session({
    name: 'hostel.warden.sid',
    secret: sessionSecret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'strict',
      secure: false,
    },
  });

  return {
    sessionMiddleware,
    close: () => repository.close(),

    // NFR-05: Sign-in status endpoint exposes no Warden data.
    getSignInStatus(request, response) {
      response.json({ authenticated: request.session?.authenticated === true });
    },

    // NFR-05: Checks credentials and records each attempt without returning credential data.
    async signIn(request, response, next) {
      try {
        const { email, password } = request.body ?? {};
        const validInput = typeof email === 'string' && typeof password === 'string';
        const authenticated = await service.signIn(email, password);
        if (!validInput) {
          response.status(400).json({ error: 'Enter the Warden email address and password.' });
          return;
        }

        if (!authenticated) {
          response.status(401).json({ error: 'Invalid email or password.' });
          return;
        }

        await regenerateSession(request);
        request.session.authenticated = true;
        request.session.wardenAccountId = 1;
        await saveSession(request);
        response.json({ authenticated: true });
      } catch (error) {
        next(error);
      }
    },

    // NFR-05: Sends reset links only through Authentication's configured SMTP service.
    async requestPasswordReset(request, response, next) {
      try {
        const { email } = request.body ?? {};
        if (typeof email !== 'string') {
          response.status(400).json({ error: 'Enter the Warden email address.' });
          return;
        }

        await service.requestPasswordReset(email);
        response.status(202).json({ message: 'If the address matches the Warden account, a reset link will be sent.' });
      } catch (error) {
        response.status(503).json({
          error: error.message || 'Password reset email could not be sent. Check the local SMTP settings and try again.',
        });
      }
    },

    // NFR-05: Accepts a one-time reset token but never returns or logs it.
    async resetPassword(request, response, next) {
      try {
        const { token, password } = request.body ?? {};
        if (typeof token !== 'string' || typeof password !== 'string') {
          response.status(400).json({ error: 'The reset link or new password is missing.' });
          return;
        }
        if (Buffer.byteLength(password, 'utf8') > 72) {
          response.status(400).json({ error: 'The new password must be at most 72 UTF-8 bytes.' });
          return;
        }

        const reset = await service.resetPassword(token, password);
        if (!reset) {
          response.status(400).json({ error: 'The reset link is invalid, expired, or already used.' });
          return;
        }
        response.json({ message: 'Password reset. Sign in with the new password.' });
      } catch (error) {
        next(error);
      }
    },

    // NFR-05: Protects all non-public API routes before any other component can answer.
    requireAuthenticated(request, response, next) {
      if (request.session?.authenticated === true) {
        next();
        return;
      }
      response.status(401).json({ error: 'Authentication required.' });
    },

    // NFR-05: Destroys the persistent Authentication session on sign-out.
    signOut(request, response, next) {
      request.session.destroy((error) => {
        if (error) {
          next(error);
          return;
        }
        response.clearCookie('hostel.warden.sid', {
          httpOnly: true,
          sameSite: 'strict',
          secure: false,
          path: '/',
        });
        response.status(204).end();
      });
    },
  };
}
