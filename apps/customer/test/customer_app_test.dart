import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:playhub_customer/features/auth/auth_screens.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:playhub_customer/core/state/app_providers.dart';
import 'package:shared_validation/shared_validation.dart';

void main() {
  testWidgets('Customer LoginScreen renders customer experience without partner/admin menus', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [sharedPrefsProvider.overrideWithValue(prefs)],
        child: MaterialApp(
          theme: PlayHubTheme.customerDark(),
          home: const LoginScreen(),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Welcome Back'), findsOneWidget);
    expect(find.text('Sign In'), findsOneWidget);
    expect(find.textContaining('Partner Workspace'), findsNothing);
    expect(find.textContaining('Admin Console'), findsNothing);
  });

  test('Shared validators and domain models enforce correctness', () {
    expect(PlayHubValidators.email('bad'), isNotNull);
    expect(PlayHubValidators.email('player@playhub.com'), isNull);
    expect(PlayHubValidators.password('123'), isNotNull);

    final venue = VenueModel.fromJson({
      'id': 'v1',
      'name': 'Skyline Gachibowli',
      'address': 'Hitech Road',
      'city': 'Hyderabad',
      'averageRating': 4.8,
      'facilities': [
        {'id': 'f1', 'venueId': 'v1', 'name': 'Main Turf', 'basePricePerHour': 1200}
      ],
    });
    expect(venue.startingPrice, 1200);
    expect(venue.averageRating, 4.8);

    final slot = AvailabilitySlot.fromJson({
      'startTime': '2026-12-07T08:00:00.000Z',
      'endTime': '2026-12-07T09:00:00.000Z',
      'price': 900,
      'isAvailable': true,
    });
    expect(slot.isAvailable, isTrue);
    expect(slot.price, 900);

    final booking = BookingModel.fromJson({
      'id': 'b1',
      'organizationId': 'org1',
      'facilityId': 'f1',
      'userId': 'u1',
      'totalPrice': 700,
      'discountAmount': 200,
      'status': 'CONFIRMED',
      'facility': {
        'name': 'Main Turf',
        'venue': {'id': 'v1', 'name': 'Skyline Gachibowli'},
      },
    });
    expect(booking.facilityId, 'f1');
    expect(booking.totalPrice, 700);
    expect(booking.discountAmount, 200);
  });
}
