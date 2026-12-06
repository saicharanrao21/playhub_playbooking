import 'package:shared_utilities/shared_utilities.dart';

class FacilityModel {
  final String id;
  final String venueId;
  final String name;
  final String? description;
  final String sportType;
  final int capacity;
  final int defaultSlotDuration;
  final String status;
  final double basePricePerHour;
  final List<String> imageUrls;

  const FacilityModel({
    required this.id,
    required this.venueId,
    required this.name,
    this.description,
    this.sportType = 'Football',
    this.capacity = 10,
    this.defaultSlotDuration = 60,
    this.status = 'ACTIVE',
    this.basePricePerHour = 800,
    this.imageUrls = const [],
  });

  factory FacilityModel.fromJson(Map<String, dynamic> json) {
    double price = PlayHubFormatters.toDouble(json['basePricePerHour'] ?? json['price']);
    final rules = (json['pricingRules'] as List<dynamic>?) ?? const [];
    if (price == 0 && rules.isNotEmpty && rules.first is Map<String, dynamic>) {
      price = PlayHubFormatters.toDouble(rules.first['pricePerSlot'] ?? rules.first['amount'], fallback: 800);
    }

    return FacilityModel(
      id: (json['id'] ?? '').toString(),
      venueId: (json['venueId'] ?? '').toString(),
      name: (json['name'] ?? 'Court').toString(),
      description: json['description']?.toString(),
      sportType: (json['sportType'] ?? json['category']?['name'] ?? 'Sports').toString(),
      capacity: PlayHubFormatters.toInt(json['capacity'], fallback: 10),
      defaultSlotDuration: PlayHubFormatters.toInt(json['defaultSlotDuration'], fallback: 60),
      status: (json['status'] ?? 'ACTIVE').toString(),
      basePricePerHour: price > 0 ? price : 800,
      imageUrls: ((json['imageUrls'] as List<dynamic>?) ?? const []).map((e) => e.toString()).toList(),
    );
  }
}

class VenueModel {
  final String id;
  final String? organizationId;
  final String name;
  final String? slug;
  final String? description;
  final String address;
  final String city;
  final String state;
  final double latitude;
  final double longitude;
  final String status;
  final double averageRating;
  final int reviewCount;
  final List<String> amenities;
  final List<String> imageUrls;
  final List<FacilityModel> facilities;
  final double? distanceKm;

  const VenueModel({
    required this.id,
    this.organizationId,
    required this.name,
    this.slug,
    this.description,
    required this.address,
    required this.city,
    this.state = '',
    this.latitude = 17.4401,
    this.longitude = 78.3489,
    this.status = 'ACTIVE',
    this.averageRating = 4.6,
    this.reviewCount = 0,
    this.amenities = const [],
    this.imageUrls = const [],
    this.facilities = const [],
    this.distanceKm,
  });

  double get startingPrice {
    if (facilities.isEmpty) return 800;
    return facilities.map((f) => f.basePricePerHour).reduce((a, b) => a < b ? a : b);
  }

  factory VenueModel.fromJson(Map<String, dynamic> json) {
    final cityRaw = json['city'];
    final cityName = cityRaw is Map<String, dynamic> ? (cityRaw['name'] ?? '').toString() : (cityRaw ?? '').toString();
    final biz = json['business'] as Map<String, dynamic>?;
    final rawFacilities = (json['facilities'] as List<dynamic>?) ?? const [];

    return VenueModel(
      id: (json['id'] ?? '').toString(),
      organizationId: (json['organizationId'] ?? biz?['organizationId'])?.toString(),
      name: (json['name'] ?? 'Sports Venue').toString(),
      slug: json['slug']?.toString(),
      description: json['description']?.toString(),
      address: (json['address'] ?? '').toString(),
      city: cityName.isEmpty ? 'Hyderabad' : cityName,
      state: (json['state'] ?? '').toString(),
      latitude: PlayHubFormatters.toDouble(json['latitude'], fallback: 17.4401),
      longitude: PlayHubFormatters.toDouble(json['longitude'], fallback: 78.3489),
      status: (json['status'] ?? 'ACTIVE').toString(),
      averageRating: PlayHubFormatters.toDouble(json['averageRating'], fallback: 4.6),
      reviewCount: PlayHubFormatters.toInt(json['reviewCount']),
      amenities: ((json['amenities'] as List<dynamic>?) ?? const []).map((e) => e.toString()).toList(),
      imageUrls: ((json['imageUrls'] as List<dynamic>?) ?? const []).map((e) => e.toString()).toList(),
      facilities: rawFacilities
          .whereType<Map<String, dynamic>>()
          .map(FacilityModel.fromJson)
          .toList(),
      distanceKm: json['distanceKm'] != null ? PlayHubFormatters.toDouble(json['distanceKm']) : null,
    );
  }
}

class AvailabilitySlot {
  final String startTime;
  final String endTime;
  final double price;
  final bool isAvailable;

  const AvailabilitySlot({
    required this.startTime,
    required this.endTime,
    required this.price,
    this.isAvailable = true,
  });

  DateTime? get startDateTime => DateTime.tryParse(startTime);
  DateTime? get endDateTime => DateTime.tryParse(endTime);

  factory AvailabilitySlot.fromJson(Map<String, dynamic> json) {
    return AvailabilitySlot(
      startTime: (json['startTime'] ?? '').toString(),
      endTime: (json['endTime'] ?? '').toString(),
      price: PlayHubFormatters.toDouble(json['price'], fallback: 800),
      isAvailable: json['isAvailable'] != false,
    );
  }
}
