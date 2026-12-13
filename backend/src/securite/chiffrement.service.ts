import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

@Injectable()
export class ChiffrementService {
  private readonly cle: Buffer;

  constructor(config: ConfigService) {
    const hex = config.get<string>('CLE_CHIFFREMENT');
    if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
      throw new Error(
        'CLE_CHIFFREMENT doit contenir 64 caractères hexadécimaux (voir le .env)',
      );
    }
    this.cle = Buffer.from(hex, 'hex');
  }

  chiffrer(texte: string): string {
    const iv = randomBytes(12);
    const chiffreur = createCipheriv('aes-256-gcm', this.cle, iv);
    const contenu = Buffer.concat([chiffreur.update(texte, 'utf8'), chiffreur.final()]);
    const tag = chiffreur.getAuthTag();
    return [iv, tag, contenu].map((b) => b.toString('base64')).join('.');
  }

  dechiffrer(valeur: string): string {
    const [iv, tag, contenu] = valeur.split('.').map((p) => Buffer.from(p, 'base64'));
    const dechiffreur = createDecipheriv('aes-256-gcm', this.cle, iv);
    dechiffreur.setAuthTag(tag);
    return Buffer.concat([dechiffreur.update(contenu), dechiffreur.final()]).toString('utf8');
  }
}