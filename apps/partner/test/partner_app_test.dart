import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:playhub_partner/core/state/partner_providers.dart';
import 'package:playhub_partner/features/auth/partner_auth_screens.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_models/shared_models.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shared_validation/shared_validation.dart';

void main() {
  testWidgets('Partner LoginScreen renders operator workspace without customer/admin menus', (tester) async {
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();

    await tester.pumpWidget(
      ProviderScope(
        overrides: [partnerPrefsProvider.overrideWithValue(prefs)],
        child: MaterialApp(
          theme: PlayHubTheme.partnerDark(),
          home: const PartnerLoginScreen(),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('Partner Workspace'), findsOneWidget);
    expect(find.text('Sign In to Workspace'), findsOneWidget);
    expect(find.textContaining('Browse Venues'), findsNothing);
    expect(find.textContaining('Platform Super Admin'), findsNothing);
  });

  test('Partner KYC validators and finance models validate correctly', () {
    expect(PlayHubValidators.pan('ABCDE1234F'), isNull);
    expect(PlayHubValidators.pan('BADPAN'), isNotNull);
    expect(PlayHubValidators.ifsc('HDFC0001234'), isNull);
    expect(PlayHubValidators.ifsc('123'), isNotNull);

    final summary = PartnerFinancialSummary.fromJson({
      'grossVolume': 50000,
      'platformCommission': 6000,
      'availableBalance': 44000,
    });
    expect(summary.availableBalance, 44000);
  });
}
