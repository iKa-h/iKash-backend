import { FeatureFlagController } from './feature-flag.controller';
import {
  FeatureFlagService,
  KYC_ENFORCEMENT_FLAG,
} from './feature-flag.service';

describe('FeatureFlagController', () => {
  it('returns public feature flags from FeatureFlagService', async () => {
    const expected = {
      kycEnforcement: false,
      flags: { [KYC_ENFORCEMENT_FLAG]: false },
    };
    const getPublicFlags = jest.fn().mockResolvedValue(expected);
    const service = {
      getPublicFlags,
    } as unknown as FeatureFlagService;

    const controller = new FeatureFlagController(service);
    await expect(controller.getPublicFlags()).resolves.toEqual(expected);
    expect(getPublicFlags).toHaveBeenCalledTimes(1);
  });
});
