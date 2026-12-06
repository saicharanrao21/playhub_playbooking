import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'app/router/partner_router.dart';
import 'core/state/partner_providers.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final prefs = await SharedPreferences.getInstance();

  runApp(
    ProviderScope(
      overrides: [partnerPrefsProvider.overrideWithValue(prefs)],
      child: const PlayHubPartnerApp(),
    ),
  );
}

class PlayHubPartnerApp extends ConsumerWidget {
  const PlayHubPartnerApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(partnerRouterProvider);
    final themeMode = ref.watch(partnerThemeModeProvider);

    return MaterialApp.router(
      title: 'PlayHub Partner',
      debugShowCheckedModeBanner: false,
      theme: PlayHubTheme.partnerLight(),
      darkTheme: PlayHubTheme.partnerDark(),
      themeMode: themeMode,
      routerConfig: router,
    );
  }
}
