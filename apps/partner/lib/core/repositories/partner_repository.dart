import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_api_contracts/shared_api_contracts.dart';
import 'package:shared_models/shared_models.dart';
import '../state/partner_providers.dart';

final partnerRepoProvider = Provider<PartnerRepository>((ref) {
  return PartnerRepository(ref.watch(partnerApiClientProvider));
});

class PartnerRepository {
  final PlayHubApiClient _client;
  PartnerRepository(this._client);

  Future<Map<String, dynamic>> onboardPartner({
    required String organizationName,
    required String displayName,
    required String legalName,
    required String panNumber,
    String? gstNumber,
    required String accountHolderName,
    required String accountNumber,
    required String ifscCode,
    required String bankName,
  }) async {
    return await _client.post(
      ApiEndpoints.onboardPartner,
      data: {
        'organizationName': organizationName.trim(),
        'displayName': displayName.trim(),
        'legalName': legalName.trim(),
        'panNumber': panNumber.trim().toUpperCase(),
        if (gstNumber != null && gstNumber.trim().isNotEmpty) 'gstNumber': gstNumber.trim().toUpperCase(),
        'accountHolderName': accountHolderName.trim(),
        'accountNumber': accountNumber.trim(),
        'ifscCode': ifscCode.trim().toUpperCase(),
        'bankName': bankName.trim(),
      },
    ) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> getDashboardStats() async {
    return await _client.get('/organizations/dashboard/stats') as Map<String, dynamic>;
  }

  Future<PartnerFinancialSummary> getFinanceSummary(String orgId) async {
    final res = await _client.get(ApiEndpoints.partnerFinanceSummary(orgId)) as Map<String, dynamic>;
    return PartnerFinancialSummary.fromJson(res);
  }

  Future<List<Map<String, dynamic>>> getBusinesses(String orgId) async {
    final res = await _client.get(ApiEndpoints.partnerBusinesses(orgId));
    if (res is List) return res.whereType<Map<String, dynamic>>().toList();
    if (res is Map && res['items'] is List) {
      return (res['items'] as List).whereType<Map<String, dynamic>>().toList();
    }
    return const [];
  }

  Future<Map<String, dynamic>> createBusiness(String orgId, String legalName, String displayName) async {
    return await _client.post(
      ApiEndpoints.partnerBusinesses(orgId),
      data: {'legalName': legalName.trim(), 'displayName': displayName.trim()},
    ) as Map<String, dynamic>;
  }

  Future<List<VenueModel>> getVenues(String orgId) async {
    final res = await _client.get(ApiEndpoints.partnerVenues(orgId)) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().map(VenueModel.fromJson).toList();
  }

  Future<VenueModel> getVenueDetails(String orgId, String venueId) async {
    final res = await _client.get('${ApiEndpoints.partnerVenues(orgId)}/$venueId') as Map<String, dynamic>;
    return VenueModel.fromJson(res);
  }

  Future<VenueModel> createVenue({
    required String orgId,
    required String businessId,
    required String name,
    required String address,
    required String city,
    required String state,
    required String postalCode,
  }) async {
    final slug = '${name.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '-')}-${DateTime.now().millisecondsSinceEpoch % 10000}';
    final res = await _client.post(
      ApiEndpoints.partnerVenues(orgId),
      query: {'businessId': businessId},
      data: {
        'name': name.trim(),
        'slug': slug,
        'address': address.trim(),
        'city': city.trim(),
        'state': state.trim(),
        'country': 'India',
        'postalCode': postalCode.trim(),
        'timezone': 'Asia/Kolkata',
      },
    ) as Map<String, dynamic>;
    return VenueModel.fromJson(res);
  }

  Future<List<Map<String, dynamic>>> getCategories() async {
    final res = await _client.get(ApiEndpoints.categories);
    return res is List ? res.whereType<Map<String, dynamic>>().toList() : const [];
  }

  Future<List<FacilityModel>> getFacilities(String orgId, String venueId) async {
    final res = await _client.get(ApiEndpoints.partnerFacilities(orgId, venueId));
    final raw = res is List ? res : ((res as Map)['items'] as List? ?? const []);
    return raw.whereType<Map<String, dynamic>>().map(FacilityModel.fromJson).toList();
  }

  Future<void> createFacility({
    required String orgId,
    required String venueId,
    required String categoryId,
    required String name,
    required int capacity,
    required int slotDuration,
  }) async {
    await _client.post(
      ApiEndpoints.partnerFacilities(orgId, venueId),
      data: {
        'categoryId': categoryId,
        'name': name.trim(),
        'capacity': capacity,
        'defaultSlotDuration': slotDuration,
        'supportedSlotDurations': [slotDuration],
      },
    );
  }

  Future<void> updateOperatingHours(String orgId, String venueId, List<Map<String, dynamic>> hours) async {
    await _client.patch(ApiEndpoints.partnerVenueOperatingHours(orgId, venueId), data: hours);
  }

  Future<void> addPricingRule({
    required String orgId,
    required String facilityId,
    required String name,
    required double pricePerSlot,
  }) async {
    await _client.post(
      ApiEndpoints.partnerFacilityPricing(orgId, facilityId),
      data: {
        'name': name.trim(),
        'pricePerSlot': pricePerSlot,
        'currency': 'INR',
        'priority': 1,
        'isDefault': true,
      },
    );
  }

  Future<void> createAvailabilityBlock({
    required String orgId,
    required String facilityId,
    required String startTimeIso,
    required String endTimeIso,
    required String reason,
  }) async {
    await _client.post(
      ApiEndpoints.partnerAvailabilityBlocks(orgId, facilityId),
      data: {
        'startTime': startTimeIso,
        'endTime': endTimeIso,
        'reason': reason,
        'isRecurring': false,
      },
    );
  }

  Future<List<BookingModel>> getBookings(String orgId) async {
    final res = await _client.get(
      ApiEndpoints.partnerBookingsAll(orgId),
      query: {'limit': 60},
    ) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().map(BookingModel.fromJson).toList();
  }

  Future<void> acceptBooking(String orgId, String bookingId) async {
    await _client.post(ApiEndpoints.partnerBookingAccept(orgId, bookingId));
  }

  Future<void> rejectBooking(String orgId, String bookingId, String reason) async {
    await _client.post(ApiEndpoints.partnerBookingReject(orgId, bookingId), data: {'reason': reason});
  }

  Future<void> completeBooking(String orgId, String bookingId) async {
    await _client.post(ApiEndpoints.partnerBookingComplete(orgId, bookingId));
  }

  Future<void> markNoShow(String orgId, String bookingId) async {
    await _client.post(ApiEndpoints.partnerBookingNoShow(orgId, bookingId));
  }

  Future<Map<String, dynamic>> checkInQr(String orgId, String qrToken) async {
    return await _client.post(
      ApiEndpoints.partnerBookingCheckIn(orgId),
      data: {'qrToken': qrToken.trim()},
    ) as Map<String, dynamic>;
  }

  Future<void> refundPayment(String orgId, String paymentId, String reason) async {
    await _client.post('/organizations/$orgId/payments/$paymentId/refund', data: {'reason': reason});
  }

  Future<List<Map<String, dynamic>>> getLedger(String orgId) async {
    final res = await _client.get(ApiEndpoints.partnerFinanceLedger(orgId)) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().toList();
  }

  Future<List<Map<String, dynamic>>> getPayouts(String orgId) async {
    final res = await _client.get(ApiEndpoints.partnerFinancePayouts(orgId)) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().toList();
  }

  Future<void> requestPayout(String orgId, double amount) async {
    await _client.post(ApiEndpoints.partnerFinancePayouts(orgId), data: {'amount': amount});
  }

  Future<List<Map<String, dynamic>>> getSettlements(String orgId) async {
    final res = await _client.get(ApiEndpoints.partnerFinanceSettlements(orgId)) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().toList();
  }

  Future<List<Map<String, dynamic>>> getCoupons(String orgId) async {
    final res = await _client.get(ApiEndpoints.partnerCoupons(orgId));
    if (res is List) return res.whereType<Map<String, dynamic>>().toList();
    if (res is Map && res['items'] is List) {
      return (res['items'] as List).whereType<Map<String, dynamic>>().toList();
    }
    return const [];
  }

  Future<void> createCoupon(String orgId, {required String code, required String description, required double value}) async {
    await _client.post(
      ApiEndpoints.partnerCoupons(orgId),
      data: {
        'code': code.trim().toUpperCase(),
        'description': description.trim(),
        'discountType': 'PERCENTAGE',
        'discountValue': value,
        'validFrom': DateTime.now().toIso8601String(),
        'validTo': DateTime.now().add(const Duration(days: 60)).toIso8601String(),
      },
    );
  }

  Future<List<Map<String, dynamic>>> getMembers(String orgId) async {
    final res = await _client.get(ApiEndpoints.orgMembers(orgId));
    return res is List ? res.whereType<Map<String, dynamic>>().toList() : const [];
  }

  Future<void> inviteMember(String orgId, String email, String roleName) async {
    await _client.post(
      ApiEndpoints.orgInviteMember(orgId),
      data: {'email': email.trim(), 'roleName': roleName},
    );
  }

  Future<void> updateMemberRole(String orgId, String membershipId, String roleName) async {
    await _client.patch(ApiEndpoints.orgMemberRole(orgId, membershipId), data: {'roleName': roleName});
  }

  Future<void> removeMember(String orgId, String membershipId) async {
    await _client.delete(ApiEndpoints.orgMemberDelete(orgId, membershipId));
  }

  Future<Map<String, dynamic>> getAnalyticsOverview(String orgId) async {
    return await _client.get(ApiEndpoints.partnerAnalyticsOverview(orgId)) as Map<String, dynamic>;
  }

  Future<List<Map<String, dynamic>>> getDisputes(String orgId) async {
    final res = await _client.get(ApiEndpoints.partnerDisputes(orgId)) as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().toList();
  }

  Future<List<AppNotificationModel>> getNotifications(String orgId) async {
    final res = await _client.get('/organizations/$orgId/notifications') as Map<String, dynamic>;
    return ((res['items'] as List?) ?? const []).whereType<Map<String, dynamic>>().map(AppNotificationModel.fromJson).toList();
  }

  Future<Map<String, dynamic>> getOrgSettings(String orgId) async {
    return await _client.get(ApiEndpoints.orgSettings(orgId)) as Map<String, dynamic>;
  }

  Future<void> updateOrgSettings(String orgId, Map<String, dynamic> settings) async {
    await _client.patch(ApiEndpoints.orgSettings(orgId), data: {'settings': settings});
  }
}
