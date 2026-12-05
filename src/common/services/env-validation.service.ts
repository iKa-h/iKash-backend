import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const CRITICAL_ENV_VARS = [
  'DATABASE_URL',
  'JWT_SECRET',
  'STELLAR_HORIZON_URL',
  'STELLAR_NETWORK',
  'STELLAR_SIGNER_SECRET',
  'TRUSTLESS_WORK_API_URL',
  'TRUSTLESS_WORK_API_KEY',
  'TRUSTLESS_WORK_USDC_ISSUER',
] as const;

export const KYC_CRITICAL_ENV_VARS = [
  'DIDIT_API_KEY',
  'DIDIT_WEBHOOK_SECRET',
  'DIDIT_API_URL',
  'DIDIT_WORKFLOW_ID',
  'KYC_CALLBACK_URL',
] as const;

@Injectable()
export class EnvValidationService implements OnModuleInit {
  private readonly logger = new Logger(EnvValidationService.name);

  constructor(private readonly configService: ConfigService) {}

  onModuleInit() {
    if (
      process.env.NODE_ENV === 'test' &&
      !process.env.ENFORCE_ENV_VALIDATION
    ) {
      return;
    }
    this.validateCriticalEnvs();
  }

  private isKycEnforcementEnabledForBoot(): boolean {
    const raw =
      this.configService.get<string>('KYC_ENABLED') ?? process.env.KYC_ENABLED;
    if (raw !== undefined && raw !== null && raw.trim() !== '') {
      const normalized = raw.trim().toLowerCase();
      if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
      if (['false', '0', 'no', 'off'].includes(normalized)) return false;
    }

    const network = (
      this.configService.get<string>('STELLAR_NETWORK') ??
      process.env.STELLAR_NETWORK ??
      ''
    ).toLowerCase();
    // Safe default: require KYC/Didit envs outside testnet.
    return network !== 'testnet';
  }

  getRequiredEnvKeys(): string[] {
    const keys: string[] = [...CRITICAL_ENV_VARS];
    if (this.isKycEnforcementEnabledForBoot()) {
      keys.push(...KYC_CRITICAL_ENV_VARS);
    }
    return keys;
  }

  validateCriticalEnvs(
    requiredKeys: readonly string[] = this.getRequiredEnvKeys(),
  ) {
    const missingKeys: string[] = [];

    for (const key of requiredKeys) {
      const val = this.configService.get<string>(key);
      if (val === undefined || val === null || val.trim() === '') {
        missingKeys.push(key);
      }
    }

    if (missingKeys.length > 0) {
      const errorMsg = `Missing or empty critical environment variable(s): ${missingKeys.join(', ')}`;
      this.logger.error(errorMsg);
      throw new Error(errorMsg);
    }
  }
}
