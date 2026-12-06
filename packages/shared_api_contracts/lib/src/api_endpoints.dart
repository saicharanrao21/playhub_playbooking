abstract final class ApiEndpoints {
  // Auth
  static const String login = '/auth/login';
  static const String register = '/auth/register';
  static const String refresh = '/auth/refresh';
  static const String logout = '/auth/logout';
  static const String me = '/auth/me';
  static const String changePassword = '/auth/change-password';
  static const String sessions = '/auth/sessions';
  static String revokeSession(String sessionId) => '/auth/sessions/$sessionId';
  static const String requestOtp = '/auth/otp/request';
  static const String verifyOtp = '/auth/otp/verify';
  static const String forgotPassword = '/auth/password/forgot';
  static const String resetPassword = '/auth/password/reset';

  // Public Discovery, Search, Venue Details & Reviews
  static const String cities = '/cities';
  static const String categories = '/categories';
  static const String discoveryVenues = '/discovery/venues';
  static const String discoveryNearby = '/discovery/venues/nearby';
  static const String reverseGeocode = '/discovery/geocode/reverse';
  static const String search = '/search';
  static const String searchSuggestions = '/search/suggestions';
  static const String recommendations = '/recommendations';
  static const String platformFlags = '/platform/flags';
  static const String availableCoupons = '/coupons/available';

  static String venueDetails(String venueId) => '/venues/$venueId';
  static String venueReviews(String venueId) => '/venues/$venueId/reviews';
  static String venueAvailability(String venueId) => '/venues/$venueId/availability';
  static String facilityAvailability(String facilityId) => '/facilities/$facilityId/availability';

  // Customer Direct Routes (No OrganizationGuard required)
  static const String customerBookings = '/bookings';
  static const String myBookings = '/bookings/me';
  static String customerBooking(String id) => '/bookings/$id';
  static String cancelCustomerBooking(String id) => '/bookings/$id/cancel';
  static String rescheduleCustomerBooking(String id) => '/bookings/$id/reschedule';
  static String bookingQrPass(String id) => '/bookings/$id/qr-pass';

  static const String customerPaymentOrder = '/payments/order';
  static const String customerPaymentVerify = '/payments/verify';
  static const String myPayments = '/payments/me';

  static const String myNotifications = '/notifications/me';
  static String markNotificationRead(String id) => '/notifications/me/$id/read';
  static const String markAllNotificationsRead = '/notifications/me/read-all';

  // Wallet, Loyalty, Memberships, Support, Chat, Communication
  static const String wallet = '/wallet';
  static const String walletTopup = '/wallet/topup';
  static const String loyaltyAccount = '/loyalty/account';
  static const String loyaltyTransactions = '/loyalty/transactions';
  static const String referralCode = '/loyalty/referral-code';
  static const String applyReferral = '/loyalty/referrals/apply';
  static const String membershipPlans = '/memberships/plans';
  static const String myMembership = '/memberships/my-membership';
  static const String purchaseMembership = '/memberships/purchase';
  static const String supportTickets = '/support/tickets';
  static const String disputes = '/support/disputes';
  static String bookingDisputes(String bookingId) => '/bookings/$bookingId/disputes';
  static const String communicationDevices = '/communication/devices';
  static const String communicationPreferences = '/communication/preferences';
  static String matchChatMessages(String matchId) => '/matches/$matchId/chat/messages';
  static String matchCourtArrival(String matchId) => '/matches/$matchId/chat/court-arrival';

  // Partner Multi-Tenant Routes
  static const String myOrganizations = '/organizations/my';
  static const String onboardPartner = '/organizations/onboard';
  static String orgDashboard(String orgId) => '/organizations/$orgId';
  static String orgMembers(String orgId) => '/organizations/$orgId/members';
  static String orgInviteMember(String orgId) => '/organizations/$orgId/members/invite';
  static String orgMemberRole(String orgId, String mId) => '/organizations/$orgId/members/$mId/role';
  static String orgMemberDelete(String orgId, String mId) => '/organizations/$orgId/members/$mId';
  static String orgSettings(String orgId) => '/organizations/$orgId/settings';
  static String partnerBusinesses(String orgId) => '/organizations/$orgId/businesses';
  static String partnerVenues(String orgId) => '/organizations/$orgId/venues';
  static String partnerVenueOperatingHours(String orgId, String venueId) =>
      '/organizations/$orgId/venues/$venueId/operating-hours';
  static String partnerFacilities(String orgId, String venueId) =>
      '/organizations/$orgId/venues/$venueId/facilities';
  static String partnerFacilityPricing(String orgId, String fId) =>
      '/organizations/$orgId/facilities/$fId/pricing-rules';
  static String partnerAvailabilityBlocks(String orgId, String fId) =>
      '/organizations/$orgId/facilities/$fId/blocks';
  static String partnerBookingsAll(String orgId) => '/organizations/$orgId/bookings/all';
  static String partnerBookingCheckIn(String orgId) => '/organizations/$orgId/bookings/check-in';
  static String partnerBookingAccept(String orgId, String id) => '/organizations/$orgId/bookings/$id/accept';
  static String partnerBookingReject(String orgId, String id) => '/organizations/$orgId/bookings/$id/reject';
  static String partnerBookingComplete(String orgId, String id) => '/organizations/$orgId/bookings/$id/complete';
  static String partnerBookingNoShow(String orgId, String id) => '/organizations/$orgId/bookings/$id/no-show';
  static String partnerFinanceSummary(String orgId) => '/organizations/$orgId/finance/summary';
  static String partnerFinanceLedger(String orgId) => '/organizations/$orgId/finance/transactions';
  static String partnerFinancePayouts(String orgId) => '/organizations/$orgId/finance/payouts';
  static String partnerFinancePayoutRequest(String orgId) => '/organizations/$orgId/finance/payouts/request';
  static String partnerFinanceSettlements(String orgId) => '/organizations/$orgId/finance/settlements';
  static String partnerCoupons(String orgId) => '/organizations/$orgId/coupons';
  static String partnerDisputes(String orgId) => '/organizations/$orgId/disputes';
  static String partnerAnalyticsOverview(String orgId) => '/organizations/$orgId/analytics/dashboard';
  static String partnerReportsCsv(String orgId) => '/organizations/$orgId/analytics/exports/csv';
}
