import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(contexte: ExecutionContext): boolean {
    const attendu = this.config.get<string>('ADMIN_TOKEN');
    const requete = contexte.switchToHttp().getRequest();
    const recu = requete.headers['x-admin-token'];

    if (!attendu || typeof recu !== 'string') {
      throw new UnauthorizedException('Jeton administrateur requis');
    }
    const a = Buffer.from(attendu);
    const b = Buffer.from(recu);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new UnauthorizedException('Jeton administrateur invalide');
    }
    return true;
  }
}