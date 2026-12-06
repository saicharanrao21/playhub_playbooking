import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../features/auth/partner_auth_screens.dart';
import '../../features/dashboard/partner_dashboard_screens.dart';
import '../../features/finance/partner_finance_screens.dart';
import '../../features/operations/partner_ops_screens.dart';
import '../../features/venues/partner_venues_screens.dart';

final partnerRouterProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: '/',
    routes: [
      GoRoute(path: '/', builder: (_, _) => const PartnerSplashScreen()),
      GoRoute(path: '/login', builder: (_, _) => const PartnerLoginScreen()),
      GoRoute(path: '/register', builder: (_, _) => const PartnerRegisterScreen()),
      GoRoute(path: '/onboarding', builder: (_, _) => const PartnerOnboardingWizardScreen()),
      GoRoute(path: '/orgs', builder: (_, _) => const PartnerOrgSwitcherScreen()),
      GoRoute(
        path: '/venues/:venueId',
        builder: (_, s) => PartnerVenueDetailScreen(venueId: s.pathParameters['venueId']!),
      ),
      GoRoute(
        path: '/venues/:venueId/facilities/:facilityId',
        builder: (_, s) => PartnerCourtPricingBlockScreen(
          venueId: s.pathParameters['venueId']!,
          facilityId: s.pathParameters['facilityId']!,
        ),
      ),
      GoRoute(path: '/staff', builder: (_, _) => const PartnerStaffScreen()),
      GoRoute(path: '/promotions', builder: (_, _) => const PartnerPromotionsScreen()),
      GoRoute(path: '/analytics', builder: (_, _) => const PartnerAnalyticsScreen()),
      GoRoute(path: '/disputes', builder: (_, _) => const PartnerDisputesScreen()),
      GoRoute(path: '/notifications', builder: (_, _) => const PartnerNotificationsScreen()),
      GoRoute(path: '/settings', builder: (_, _) => const PartnerOrgSettingsScreen()),
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => PartnerShellScreen(navigationShell: shell),
        branches: [
          StatefulShellBranch(routes: [GoRoute(path: '/home', builder: (_, _) => const PartnerDashboardScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/bookings', builder: (_, _) => const PartnerBookingsScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/checkin', builder: (_, _) => const PartnerQrCheckInScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/venues', builder: (_, _) => const PartnerVenuesScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/finance', builder: (_, _) => const PartnerFinanceScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/more', builder: (_, _) => const PartnerHubMenuScreen())]),
        ],
      ),
    ],
  );
});
