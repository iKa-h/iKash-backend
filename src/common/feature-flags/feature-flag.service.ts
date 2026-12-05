import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../prisma/prisma.service';

export const KYC_ENFORCEMENT_FLAG = 'kyc_enforcement';

export interface PublicFeatureFlags {
  kycEnforcement: boolean;
  flags: {
    [KYC_ENFORCEMENT_FLAG]: boolean;
  };
}

@Injectable()
export class FeatureFlagService {
  private readonly logger = new Logger(FeatureFlagService.name);
  private readonly cache = new Map<
    string,
    { value: boolean; expiresAt: number }
  >();
  private readonly cacheTtlMs = 30_000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async isEnabled(key: string, defaultValue?: boolean): Promise<boolean> {
    const now = Date.now();
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > now) return cached.value;

    const resolvedDefault = defaultValue ?? this.getDefaultForKey(key);

    try {
      const flag = await this.prisma.featureFlag.findUnique({ where: { key } });
      const value = flag ? flag.enabled : resolvedDefault;
      this.cache.set(key, { value, expiresAt: now + this.cacheTtlMs });
      return value;
    } catch (error) {
      this.logger.warn(
        `Failed to read feature flag "${key}", using default (${resolvedDefault}): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return resolvedDefault;
    }
  }

  async isKycEnforcementEnabled(): Promise<boolean> {
    return this.isEnabled(
      KYC_ENFORCEMENT_FLAG,
      this.getDefaultKycEnforcement(),
    );
  }

  async getPublicFlags(): Promise<PublicFeatureFlags> {
    const kycEnforcement = await this.isKycEnforcementEnabled();
    return {
      kycEnforcement,
      flags: {
        [KYC_ENFORCEMENT_FLAG]: kycEnforcement,
      },
    };
  }

  getDefaultKycEnforcement(): boolean {
    const envFlag = this.parseBoolean(
      this.configService.get<string>('KYC_ENABLED') ?? process.env.KYC_ENABLED,
    );
    if (envFlag !== undefined) return envFlag;

    const network = (
      this.configService.get<string>('STELLAR_NETWORK') ??
      process.env.STELLAR_NETWORK ??
      ''
    ).toLowerCase();
    // Safe default: enforce outside testnet, do not enforce on testnet unless explicitly enabled.
    return network !== 'testnet';
  }

  private getDefaultForKey(key: string): boolean {
    if (key === KYC_ENFORCEMENT_FLAG) return this.getDefaultKycEnforcement();
    return false;
  }

  private parseBoolean(value?: string): boolean | undefined {
    if (value === undefined || value === null || value === '') return undefined;
    const normalized = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
    if (['false', '0', 'no', 'off'].includes(normalized)) return false;
    return undefined;
  }
}
