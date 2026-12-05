import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  FeatureFlagService,
  KYC_ENFORCEMENT_FLAG,
} from './feature-flag.service';

describe('FeatureFlagService', () => {
  const make = (
    flagRow: { key: string; enabled: boolean } | null,
    env: Record<string, string | undefined> = {},
  ) => {
    const findUnique = jest.fn().mockResolvedValue(flagRow);
    const prisma = {
      featureFlag: { findUnique },
    } as unknown as PrismaService;
    const config = {
      get: jest.fn((k: string) => env[k]),
    } as unknown as ConfigService;
    return {
      service: new FeatureFlagService(prisma, config),
      findUnique,
    };
  };

  it('uses DB flag when present', async () => {
    const { service, findUnique } = make(
      { key: KYC_ENFORCEMENT_FLAG, enabled: false },
      { STELLAR_NETWORK: 'public' },
    );
    await expect(service.isKycEnforcementEnabled()).resolves.toBe(false);
    expect(findUnique).toHaveBeenCalledWith({
      where: { key: KYC_ENFORCEMENT_FLAG },
    });
  });

  it('allows DB row to enable KYC on testnet', async () => {
    const { service } = make(
      { key: KYC_ENFORCEMENT_FLAG, enabled: true },
      { STELLAR_NETWORK: 'testnet', KYC_ENABLED: 'false' },
    );
    await expect(service.isKycEnforcementEnabled()).resolves.toBe(true);
  });

  it('falls back to testnet default (disabled) when no DB row', async () => {
    const { service } = make(null, { STELLAR_NETWORK: 'testnet' });
    await expect(service.isKycEnforcementEnabled()).resolves.toBe(false);
  });

  it('falls back to non-testnet default (enabled) when no DB row', async () => {
    const { service } = make(null, { STELLAR_NETWORK: 'public' });
    await expect(service.isKycEnforcementEnabled()).resolves.toBe(true);
  });

  it('KYC_ENABLED env overrides network fallback when no DB row', async () => {
    const { service } = make(null, {
      STELLAR_NETWORK: 'public',
      KYC_ENABLED: 'false',
    });
    await expect(service.isKycEnforcementEnabled()).resolves.toBe(false);
  });

  it('caches flag lookups within TTL', async () => {
    const { service, findUnique } = make(
      { key: KYC_ENFORCEMENT_FLAG, enabled: false },
      { STELLAR_NETWORK: 'public' },
    );
    await expect(service.isKycEnforcementEnabled()).resolves.toBe(false);
    await expect(service.isKycEnforcementEnabled()).resolves.toBe(false);
    expect(findUnique).toHaveBeenCalledTimes(1);
  });

  it('falls back to default when DB lookup fails', async () => {
    const prisma = {
      featureFlag: {
        findUnique: jest.fn().mockRejectedValue(new Error('DB unreachable')),
      },
    } as unknown as PrismaService;
    const config = {
      get: jest.fn((k: string) =>
        k === 'STELLAR_NETWORK' ? 'public' : undefined,
      ),
    } as unknown as ConfigService;
    const service = new FeatureFlagService(prisma, config);
    await expect(service.isKycEnforcementEnabled()).resolves.toBe(true);
  });

  it('returns public feature flags map using cached state', async () => {
    const { service, findUnique } = make(
      { key: KYC_ENFORCEMENT_FLAG, enabled: false },
      { STELLAR_NETWORK: 'public' },
    );

    const first = await service.getPublicFlags();
    const second = await service.getPublicFlags();

    expect(first).toEqual({
      kycEnforcement: false,
      flags: { [KYC_ENFORCEMENT_FLAG]: false },
    });
    expect(second).toEqual(first);
    expect(findUnique).toHaveBeenCalledTimes(1);
  });
});
