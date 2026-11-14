import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client, CodeChallengeMethod } from 'google-auth-library';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import * as jwt from 'jsonwebtoken';

interface LoginContext {
  state: string;
  nonce: string;
  verifier: string;
}

@Injectable()
export class GoogleOidcService {
  // Shared key is necessary across replicas; the random fallback supports local single-process dev.
  private readonly contextKey: string;
  constructor(private readonly config: ConfigService) {
    this.contextKey = config.get<string>('JWT_ACCESS_SECRET') || randomBytes(32).toString('hex');
  }

  private client() {
    if (
      this.contextKey.length < 32 ||
      this.contextKey === 'carsharing_access_jwt_secret_dev_local_2026'
    ) {
      throw new ServiceUnavailableException({
        code: 'GOOGLE_NOT_CONFIGURED',
        message: 'Cấu hình JWT_ACCESS_SECRET riêng đủ mạnh trước khi bật Google login.',
      });
    }
    const id = this.config.get<string>('GOOGLE_CLIENT_ID');
    const secret = this.config.get<string>('GOOGLE_CLIENT_SECRET');
    const callback =
      this.config.get<string>('GOOGLE_CALLBACK_URL') ||
      this.config.get<string>('GOOGLE_REDIRECT_URI');
    if (
      !id ||
      !secret ||
      !callback ||
      id.startsWith('placeholder') ||
      secret.startsWith('placeholder')
    ) {
      throw new ServiceUnavailableException({
        code: 'GOOGLE_NOT_CONFIGURED',
        message: 'Đăng nhập Google chưa được cấu hình.',
      });
    }
    let url: URL;
    try {
      url = new URL(callback);
    } catch {
      throw new ServiceUnavailableException({
        code: 'GOOGLE_NOT_CONFIGURED',
        message: 'Google callback URL không hợp lệ.',
      });
    }
    if (
      url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))
    ) {
      throw new ServiceUnavailableException({
        code: 'GOOGLE_NOT_CONFIGURED',
        message: 'Google callback phải dùng HTTPS hoặc localhost.',
      });
    }
    return {
      client: new OAuth2Client({
        clientId: id,
        clientSecret: secret,
        redirectUri: callback,
        transporterOptions: { timeout: 10000 },
      }),
      id,
    };
  }

  async begin() {
    const { client } = this.client();
    const { codeVerifier, codeChallenge } = await client.generateCodeVerifierAsync();
    const context: LoginContext = {
      state: randomBytes(32).toString('hex'),
      nonce: randomBytes(32).toString('hex'),
      verifier: codeVerifier,
    };
    return {
      cookie: jwt.sign(context, this.contextKey, {
        algorithm: 'HS256',
        expiresIn: '10m',
        audience: 'google-login',
        issuer: 'carshare',
      }),
      url: client.generateAuthUrl({
        scope: ['openid', 'email', 'profile'],
        state: context.state,
        nonce: context.nonce,
        code_challenge: codeChallenge,
        code_challenge_method: CodeChallengeMethod.S256,
      }),
    };
  }

  async complete(code: unknown, state: unknown, cookie: unknown, providerError?: unknown) {
    try {
      if (typeof cookie !== 'string' || typeof state !== 'string') throw new Error();
      const context = jwt.verify(cookie, this.contextKey, {
        algorithms: ['HS256'],
        audience: 'google-login',
        issuer: 'carshare',
      }) as LoginContext;
      const received = Buffer.from(state);
      const expected = Buffer.from(context.state);
      if (
        received.length !== expected.length ||
        !timingSafeEqual(received, expected) ||
        providerError ||
        typeof code !== 'string' ||
        !code ||
        code.length > 4096
      )
        throw new Error();
      const { client, id } = this.client();
      const { tokens } = await client.getToken({ code, codeVerifier: context.verifier });
      if (!tokens.id_token) throw new Error();
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: id });
      const payload = ticket.getPayload();
      if (
        !payload?.sub ||
        !payload.email ||
        payload.email_verified !== true ||
        (payload as typeof payload & { nonce?: string }).nonce !== context.nonce
      )
        throw new Error();
      return { subject: payload.sub, email: payload.email, name: payload.name || payload.email };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      // Do not expose provider tokens, authorization codes or upstream error bodies.
      throw new UnauthorizedException({
        code: 'GOOGLE_LOGIN_FAILED',
        message: 'Không thể xác thực Google. Hãy bắt đầu đăng nhập lại.',
      });
    }
  }
}
