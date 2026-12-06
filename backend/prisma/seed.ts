import { PrismaClient, AccountStatus, BusinessStatus, VenueStatus, FacilityStatus, OrganizationStatus, KYCStatus, DayOfWeek, BookingStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { RolePermissionsMap, Roles, RoleType } from '../src/common/constants/roles';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Password@123', 10);

  // 1. Cities
  const hyd = await prisma.city.upsert({
    where: { slug: 'hyderabad' },
    update: {},
    create: { name: 'Hyderabad', slug: 'hyderabad', state: 'Telangana' },
  });

  const blr = await prisma.city.upsert({
    where: { slug: 'bangalore' },
    update: {},
    create: { name: 'Bangalore', slug: 'bangalore', state: 'Karnataka' },
  });

  // 2. Categories
  const sports = await prisma.category.upsert({
    where: { slug: 'sports' },
    update: {},
    create: { name: 'Sports', slug: 'sports', icon: 'sports_soccer' },
  });

  // 3. Activities
  const football = await prisma.activity.upsert({
    where: { categoryId_slug: { categoryId: sports.id, slug: 'football' } },
    update: {},
    create: { name: 'Football', slug: 'football', categoryId: sports.id },
  });

  // 4. Partner User
  const partnerUser = await prisma.user.upsert({
    where: { email: 'partner@playhub.com' },
    update: {},
    create: {
      email: 'partner@playhub.com',
      fullName: 'Venkatesh Rao',
      passwordHash: passwordHash,
      status: AccountStatus.ACTIVE,
      isEmailVerified: true,
      phoneNumber: '+91 99999 88888',
    },
  });

  // 5. Partner Organization
  const partnerOrg = await prisma.organization.upsert({
    where: { slug: 'skyline-sports' },
    update: {},
    create: {
      name: 'Skyline Sports Hub',
      slug: 'skyline-sports',
      kycStatus: KYCStatus.APPROVED,
    },
  });

  // 6. Seed RBAC Roles & Permissions and bind Partner Membership
  const seedRoleWithPermissions = async (roleName: string, permStrings: string[], description: string) => {
    const permIds: { id: string }[] = [];
    for (const permStr of permStrings) {
      const [action, resource] = permStr.split(':');
      if (!action || !resource) continue;
      const perm = await prisma.permission.upsert({
        where: { action_resource: { action, resource } },
        update: {},
        create: { action, resource, description: `${action} on ${resource}` },
      });
      permIds.push({ id: perm.id });
    }
    const existingRole = await prisma.role.findUnique({ where: { name: roleName } });
    if (existingRole) {
      return prisma.role.update({
        where: { id: existingRole.id },
        data: { permissions: { set: permIds } },
      });
    }
    return prisma.role.create({
      data: {
        name: roleName,
        description,
        permissions: { connect: permIds },
      },
    });
  };

  const partnerRole = await seedRoleWithPermissions(
    'BUSINESS_OWNER',
    RolePermissionsMap[Roles.PARTNER_OWNER],
    'Business Owner & Partner Administrator',
  );
  await seedRoleWithPermissions(Roles.PARTNER_OWNER, RolePermissionsMap[Roles.PARTNER_OWNER], 'Partner Owner');
  await seedRoleWithPermissions(Roles.PARTNER_MANAGER, RolePermissionsMap[Roles.PARTNER_MANAGER], 'Venue Manager');
  await seedRoleWithPermissions(Roles.PARTNER_STAFF, RolePermissionsMap[Roles.PARTNER_STAFF], 'Facility Staff');
  await seedRoleWithPermissions(Roles.CUSTOMER, RolePermissionsMap[Roles.CUSTOMER], 'Customer');
  await seedRoleWithPermissions(Roles.PLAYHUB_SUPER_ADMIN, RolePermissionsMap[Roles.PLAYHUB_SUPER_ADMIN], 'PlayHub Super Admin');

  await prisma.membership.upsert({
    where: { userId_organizationId: { userId: partnerUser.id, organizationId: partnerOrg.id } },
    update: { roles: { set: [{ id: partnerRole.id }] } },
    create: {
      userId: partnerUser.id,
      organizationId: partnerOrg.id,
      roles: { connect: [{ id: partnerRole.id }] },
    },
  });

  // 7. Partner Business
  const partnerBusiness = await prisma.business.upsert({
    where: { id: 'biz_skyline_001' },
    update: {},
    create: {
      id: 'biz_skyline_001',
      organizationId: partnerOrg.id,
      legalName: 'Skyline Sports Ventures Pvt Ltd',
      displayName: 'Skyline Arena',
      status: BusinessStatus.ACTIVE,
    },
  });

  // 8. Partner Venue
  const venue = await prisma.venue.upsert({
    where: { businessId_slug: { businessId: partnerBusiness.id, slug: 'skyline-gachibowli' } },
    update: { timezone: 'Asia/Kolkata' },
    create: {
      businessId: partnerBusiness.id,
      cityId: hyd.id,
      name: 'Skyline Gachibowli',
      slug: 'skyline-gachibowli',
      address: 'Plot 42, Hitech City Main Road',
      city: 'Hyderabad',
      state: 'Telangana',
      country: 'India',
      postalCode: '500081',
      timezone: 'Asia/Kolkata',
      status: VenueStatus.ACTIVE,
      operatingHours: {
        create: [
          { dayOfWeek: 'MONDAY', openingTime: '06:00', closingTime: '23:00' },
          { dayOfWeek: 'TUESDAY', openingTime: '06:00', closingTime: '23:00' },
          { dayOfWeek: 'WEDNESDAY', openingTime: '06:00', closingTime: '23:00' },
          { dayOfWeek: 'THURSDAY', openingTime: '06:00', closingTime: '23:00' },
          { dayOfWeek: 'FRIDAY', openingTime: '06:00', closingTime: '23:00' },
          { dayOfWeek: 'SATURDAY', openingTime: '06:00', closingTime: '23:59' },
          { dayOfWeek: 'SUNDAY', openingTime: '06:00', closingTime: '23:59' },
        ]
      }
    },
  });

  // 9. Facility
  const facility = await prisma.facility.upsert({
    where: { id: 'fac_football_001' },
    update: { defaultSlotDuration: 60 },
    create: {
      id: 'fac_football_001',
      venueId: venue.id,
      categoryId: sports.id,
      activityId: football.id,
      name: 'Main Football Turf',
      capacity: 10,
      status: FacilityStatus.ACTIVE,
      defaultSlotDuration: 60,
    },
  });

  // 10. Pricing Rules (Phase 55 focus)
  await prisma.pricingRule.deleteMany({ where: { facilityId: facility.id } });

  await prisma.pricingRule.createMany({
    data: [
      {
        facilityId: facility.id,
        name: 'Base Weekday Rate',
        basePrice: 500,
        daysOfWeek: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'],
        priority: 0,
      },
      {
        facilityId: facility.id,
        name: 'Peak Hour Surcharge',
        basePrice: 800,
        startTime: '17:00',
        endTime: '22:00',
        daysOfWeek: ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'],
        priority: 10,
      },
      {
        facilityId: facility.id,
        name: 'Weekend Special',
        basePrice: 1000,
        daysOfWeek: ['SATURDAY', 'SUNDAY'],
        priority: 5,
      }
    ]
  });

  // 11. Availability Block
  await prisma.availabilityBlock.deleteMany({ where: { facilityId: facility.id } });
  await prisma.availabilityBlock.create({
    data: {
      facilityId: facility.id,
      startTime: new Date('2026-08-30T10:00:00Z'),
      endTime: new Date('2026-08-30T12:00:00Z'),
      reason: 'MAINTENANCE',
      notes: 'Monthly turf cleaning',
    }
  });

  // 12. Test Bookings for Phase 56
  const customerUser = await prisma.user.upsert({
    where: { email: 'customer@playhub.com' },
    update: {},
    create: {
      email: 'customer@playhub.com',
      fullName: 'Rahul Customer',
      passwordHash: passwordHash,
      status: AccountStatus.ACTIVE,
      isEmailVerified: true,
    },
  });

  await prisma.booking.deleteMany({ where: { organizationId: partnerOrg.id } });

  // 12a. Pending Booking
  await prisma.booking.create({
    data: {
      organizationId: partnerOrg.id,
      userId: customerUser.id,
      facilityId: facility.id,
      startTime: new Date('2026-08-31T17:00:00Z'),
      endTime: new Date('2026-08-31T18:00:00Z'),
      status: BookingStatus.PENDING,
      totalPrice: 500,
      currency: 'INR',
    }
  });

  // 12b. Confirmed Booking
  await prisma.booking.create({
    data: {
      organizationId: partnerOrg.id,
      userId: customerUser.id,
      facilityId: facility.id,
      startTime: new Date('2026-08-31T19:00:00Z'),
      endTime: new Date('2026-08-31T20:00:00Z'),
      status: BookingStatus.CONFIRMED,
      totalPrice: 800,
      currency: 'INR',
    }
  });

  // 13. Finance Foundation
  const existingConfig = await prisma.commissionConfig.findFirst({ where: { organizationId: null } });
  if (!existingConfig) {
    await prisma.commissionConfig.create({
      data: {
        percentage: 10.0,
        fixedFee: 0,
        currency: 'INR',
        isActive: true,
      }
    });
  }

  // 14. Super Admin Foundation (Phase 58)
  const superAdminUser = await prisma.user.upsert({
    where: { email: 'superadmin@playhub.com' },
    update: {
      isPlatformAdmin: true,
      platformRole: 'PLAYHUB_SUPER_ADMIN',
      status: AccountStatus.ACTIVE,
    },
    create: {
      email: 'superadmin@playhub.com',
      fullName: 'Platform Super Admin',
      passwordHash: passwordHash,
      status: AccountStatus.ACTIVE,
      isPlatformAdmin: true,
      platformRole: 'PLAYHUB_SUPER_ADMIN',
      isEmailVerified: true,
    },
  });

  const platformOrg = await prisma.organization.upsert({
    where: { slug: 'playhub-hq' },
    update: {},
    create: {
      name: 'PlayHub Headquarters',
      slug: 'playhub-hq',
      status: OrganizationStatus.ACTIVE,
      kycStatus: KYCStatus.APPROVED,
    },
  });

  const platformRole = await seedRoleWithPermissions(
    'PLATFORM_ADMIN',
    RolePermissionsMap[Roles.PLAYHUB_SUPER_ADMIN],
    'Global Platform Administrator',
  );

  await prisma.membership.upsert({
    where: { userId_organizationId: { userId: superAdminUser.id, organizationId: platformOrg.id } },
    update: { roles: { set: [{ id: platformRole.id }] } },
    create: {
      userId: superAdminUser.id,
      organizationId: platformOrg.id,
      roles: { connect: [{ id: platformRole.id }] },
    },
  });

  // 15. Enterprise Platform Defaults (Feature Flags, Settings, Connectors, Coupons, Membership Plan)
  const defaultFlags = [
    { key: 'wallet_payments', name: 'PlayHub Wallet Checkout', description: 'Allow customers to pay via internal wallet', isEnabled: true },
    { key: 'dynamic_pricing', name: 'Dynamic Peak Pricing', description: 'Time/demand pricing rules engine', isEnabled: true },
    { key: 'match_chat', name: 'Real-Time Match Chat', description: 'Socket.io match room & arrival alerts', isEnabled: true },
    { key: 'loyalty_rewards', name: 'Loyalty & Referrals', description: 'Earn & redeem points on bookings', isEnabled: true },
    { key: 'instant_refunds', name: 'Automated Wallet Refunds', description: 'Instant cancellation refund credit to wallet', isEnabled: true },
  ];
  for (const f of defaultFlags) {
    await prisma.featureFlag.upsert({
      where: { key: f.key },
      update: { name: f.name, description: f.description },
      create: { ...f, rolloutPercentage: 100 },
    });
  }

  const defaultSettings = [
    { key: 'booking.cancellation_window_hours', value: 24, category: 'BOOKING', description: 'Full-refund cutoff hours before slot start', isPublic: true },
    { key: 'finance.default_commission_pct', value: 12, category: 'FINANCE', description: 'Default platform marketplace commission (%)', isPublic: false },
    { key: 'finance.tax_rate_pct', value: 18, category: 'FINANCE', description: 'Default GST rate on platform fees (%)', isPublic: false },
    { key: 'loyalty.earn_rate_per_100', value: 2, category: 'GENERAL', description: 'Loyalty points awarded per Rs 100 spent', isPublic: true },
  ];
  for (const s of defaultSettings) {
    await prisma.platformSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s as any,
    });
  }

  const defaultConnectors = [
    { category: 'PAYMENTS', activeProvider: 'RAZORPAY', fallbackOrder: ['STRIPE', 'WALLET'] },
    { category: 'EMAIL', activeProvider: 'RESEND', fallbackOrder: ['SENDGRID'] },
    { category: 'SMS', activeProvider: 'TWILIO', fallbackOrder: ['VONAGE'] },
    { category: 'WHATSAPP', activeProvider: 'META_CLOUD', fallbackOrder: ['GUPSHUP'] },
    { category: 'PUSH', activeProvider: 'FIREBASE_FCM', fallbackOrder: ['ONESIGNAL'] },
    { category: 'STORAGE', activeProvider: 'LOCAL_FS', fallbackOrder: ['AWS_S3', 'CLOUDFLARE_R2'] },
    { category: 'MAPS', activeProvider: 'OPENSTREETMAP_NOMINATIM', fallbackOrder: ['GOOGLE_MAPS'] },
    { category: 'ANALYTICS', activeProvider: 'PROMETHEUS', fallbackOrder: ['POSTHOG'] },
    { category: 'MONITORING', activeProvider: 'SENTRY', fallbackOrder: ['OTEL'] },
    { category: 'KYC', activeProvider: 'MANUAL_REVIEW', fallbackOrder: ['KARZA'] },
  ];
  for (const c of defaultConnectors) {
    await prisma.connectorConfig.upsert({
      where: { category: c.category },
      update: {},
      create: { ...c, isEnabled: true, healthStatus: 'UNKNOWN' },
    });
  }

  await prisma.coupon.upsert({
    where: { code: 'PLAYFIRST' },
    update: {},
    create: {
      code: 'PLAYFIRST',
      description: '15% off on your first court booking (up to ₹200)',
      discountType: 'PERCENTAGE',
      discountValue: 15,
      maxDiscountAmount: 200,
      minBookingAmount: 300,
      validFrom: new Date('2026-01-01T00:00:00Z'),
      validTo: new Date('2027-12-31T23:59:59Z'),
      isActive: true,
    },
  });

  await prisma.membershipPlan.upsert({
    where: { code: 'PLAYHUB_PRO_MONTHLY' },
    update: {},
    create: {
      code: 'PLAYHUB_PRO_MONTHLY',
      name: 'PlayHub Pro Monthly',
      description: '10% flat member discount on all partner venues + priority check-in',
      status: 'ACTIVE',
      price: 499,
      currency: 'INR',
      duration: 1,
      durationUnit: 'MONTHS',
      benefits: { discountPercentage: 10, priorityBooking: true },
    },
  });

  await prisma.venue.updateMany({
    where: { slug: 'skyline-gachibowli' },
    data: {
      amenities: ['Floodlights', 'FIFA Pro Turf', 'Changing Rooms', 'Drinking Water', 'Parking'],
      averageRating: 4.8,
      reviewCount: 1,
    },
  });

  console.log('Seed enterprise foundation completed successfully');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
