import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_models/shared_models.dart';
import '../../features/auth/auth_screens.dart';
import '../../features/booking/booking_screens.dart';
import '../../features/discovery/discovery_screens.dart';
import '../../features/engagement/engagement_screens.dart';
import '../../features/profile/profile_screens.dart';
import '../../features/venues/venue_screens.dart';

final customerRouterProvider = Provider<GoRouter>((ref) {
  return GoRouter(
    initialLocation: '/',
    routes: [
      GoRoute(path: '/', builder: (_, _) => const SplashScreen()),
      GoRoute(path: '/onboarding', builder: (_, _) => const OnboardingScreen()),
      GoRoute(path: '/login', builder: (_, _) => const LoginScreen()),
      GoRoute(path: '/register', builder: (_, _) => const RegisterScreen()),
      GoRoute(path: '/otp', builder: (_, _) => const OtpVerifyScreen()),
      GoRoute(path: '/forgot-password', builder: (_, _) => const ForgotPasswordScreen()),
      GoRoute(path: '/location', builder: (_, _) => const LocationSelectionScreen()),
      GoRoute(path: '/map', builder: (_, _) => const MapDiscoveryScreen()),
      GoRoute(
        path: '/venues/:id',
        builder: (_, state) => VenueDetailScreen(venueId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/venues/:id/slots',
        builder: (_, state) => SlotAvailabilityScreen(
          venueId: state.pathParameters['id']!,
          initialFacilityId: state.uri.queryParameters['facilityId'],
        ),
      ),
      GoRoute(
        path: '/venues/:id/reviews',
        builder: (_, state) => VenueReviewsScreen(venueId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/checkout',
        builder: (_, state) {
          final extra = state.extra as Map<String, dynamic>;
          return CheckoutScreen(
            venue: extra['venue'] as VenueModel,
            facility: extra['facility'] as FacilityModel,
            slot: extra['slot'] as AvailabilitySlot,
          );
        },
      ),
      GoRoute(
        path: '/booking-success/:id',
        builder: (_, state) => BookingSuccessScreen(bookingId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/bookings/:id',
        builder: (_, state) => BookingDetailScreen(bookingId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/bookings/:id/qr',
        builder: (_, state) => QrTicketScreen(bookingId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/matches/:matchId/chat',
        builder: (_, state) => MatchChatScreen(matchId: state.pathParameters['matchId']!),
      ),
      GoRoute(path: '/notifications', builder: (_, _) => const NotificationsScreen()),
      GoRoute(path: '/loyalty', builder: (_, _) => const LoyaltyScreen()),
      GoRoute(path: '/referrals', builder: (_, _) => const ReferralsScreen()),
      GoRoute(path: '/memberships', builder: (_, _) => const MembershipsScreen()),
      GoRoute(path: '/coupons', builder: (_, _) => const CouponsScreen()),
      GoRoute(path: '/payments', builder: (_, _) => const PaymentHistoryScreen()),
      GoRoute(path: '/profile/edit', builder: (_, _) => const EditProfileScreen()),
      GoRoute(path: '/support', builder: (_, _) => const SupportTicketsScreen()),
      GoRoute(
        path: '/disputes',
        builder: (_, state) => DisputesScreen(prefillBookingId: state.uri.queryParameters['bookingId']),
      ),
      GoRoute(path: '/settings', builder: (_, _) => const SettingsScreen()),
      GoRoute(path: '/settings/security', builder: (_, _) => const SecuritySessionsScreen()),
      GoRoute(path: '/legal', builder: (_, _) => const TermsLegalScreen()),
      StatefulShellRoute.indexedStack(
        builder: (_, _, shell) => CustomerShellScreen(navigationShell: shell),
        branches: [
          StatefulShellBranch(routes: [GoRoute(path: '/home', builder: (_, _) => const CustomerHomeScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/explore', builder: (_, _) => const ExploreSearchScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/bookings', builder: (_, _) => const MyBookingsScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/wallet', builder: (_, _) => const WalletScreen())]),
          StatefulShellBranch(routes: [GoRoute(path: '/profile', builder: (_, _) => const ProfileScreen())]),
        ],
      ),
    ],
  );
});
