import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'app/router/customer_router.dart';
import 'core/state/app_providers.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final prefs = await SharedPreferences.getInstance();

  runApp(
    ProviderScope(
      overrides: [
        sharedPrefsProvider.overrideWithValue(prefs),
      ],
      child: const PlayHubCustomerApp(),
    ),
  );
}

class PlayHubCustomerApp extends ConsumerWidget {
  const PlayHubCustomerApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(customerRouterProvider);
    final themeMode = ref.watch(themeModeProvider);

    return MaterialApp.router(
      title: 'PlayHub',
      debugShowCheckedModeBanner: false,
      theme: PlayHubTheme.customerLight(),
      darkTheme: PlayHubTheme.customerDark(),
      themeMode: themeMode,
      routerConfig: router,
    );
  }
}
