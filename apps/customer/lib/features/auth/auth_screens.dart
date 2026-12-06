import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_ui/shared_ui.dart';
import 'package:shared_validation/shared_validation.dart';
import '../../core/state/app_providers.dart';
import '../../core/repositories/customer_repository.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() async {
      await ref.read(authStateProvider.notifier).restoreSession();
      if (!mounted) return;
      final status = ref.read(authStateProvider).status;
      if (status == AuthStatus.authenticated) {
        context.go('/home');
      } else {
        context.go('/onboarding');
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [PlayHubColors.darkBg, PlayHubColors.darkSurfaceElevated],
          ),
        ),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 84,
                height: 84,
                decoration: BoxDecoration(
                  color: PlayHubColors.primary.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: PlayHubColors.primary, width: 1.6),
                ),
                child: const Icon(Icons.sports_soccer_rounded, size: 42, color: PlayHubColors.primary),
              ),
              const SizedBox(height: 20),
              Text(
                'PLAYHUB',
                style: Theme.of(context).textTheme.displaySmall?.copyWith(
                      letterSpacing: 3,
                      color: PlayHubColors.textLight,
                    ),
              ),
              const SizedBox(height: 6),
              Text(
                'Book Courts. Play Live.',
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: PlayHubColors.primaryBright),
              ),
              const SizedBox(height: 32),
              const CircularProgressIndicator(color: PlayHubColors.primary),
            ],
          ),
        ),
      ),
    );
  }
}

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final PageController _controller = PageController();
  int _page = 0;

  static const _slides = [
    (
      icon: Icons.explore_rounded,
      title: 'Discover Pro Venues Nearby',
      subtitle: 'Search floodlit turfs, badminton courts, cricket nets & pickleball arenas with live distances and verified ratings.',
    ),
    (
      icon: Icons.qr_code_2_rounded,
      title: 'Instant Slot Lock & QR Pass',
      subtitle: 'Zero double-booking. Lock your court slot in seconds, pay with UPI, card, or PlayHub Wallet, and scan in at the gate.',
    ),
    (
      icon: Icons.emoji_events_rounded,
      title: 'Earn Rewards & Match Chat',
      subtitle: 'Coordinate court arrivals live with teammates, unlock PlayHub Pro discounts, and earn loyalty points every game.',
    ),
  ];

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            children: [
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: () => context.go('/home'),
                  child: const Text('Explore First'),
                ),
              ),
              Expanded(
                child: PageView.builder(
                  controller: _controller,
                  itemCount: _slides.length,
                  onPageChanged: (i) => setState(() => _page = i),
                  itemBuilder: (_, i) {
                    final s = _slides[i];
                    return Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 120,
                          height: 120,
                          decoration: BoxDecoration(
                            color: PlayHubColors.primary.withValues(alpha: 0.14),
                            shape: BoxShape.circle,
                            border: Border.all(color: PlayHubColors.primary.withValues(alpha: 0.5), width: 1.5),
                          ),
                          child: Icon(s.icon, size: 54, color: PlayHubColors.primary),
                        ),
                        const SizedBox(height: 36),
                        Text(s.title, style: tt.headlineMedium, textAlign: TextAlign.center),
                        const SizedBox(height: 14),
                        Text(s.subtitle, style: tt.bodyMedium, textAlign: TextAlign.center),
                      ],
                    );
                  },
                ),
              ),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: List.generate(
                  _slides.length,
                  (i) => AnimatedContainer(
                    duration: const Duration(milliseconds: 220),
                    margin: const EdgeInsets.symmetric(horizontal: 4),
                    height: 8,
                    width: _page == i ? 26 : 8,
                    decoration: BoxDecoration(
                      color: _page == i ? PlayHubColors.primary : PlayHubColors.darkBorder,
                      borderRadius: BorderRadius.circular(999),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 28),
              PlayHubPrimaryButton(
                label: _page == _slides.length - 1 ? 'Sign In to PlayHub' : 'Next',
                onPressed: () {
                  if (_page < _slides.length - 1) {
                    _controller.nextPage(duration: const Duration(milliseconds: 260), curve: Curves.easeOut);
                  } else {
                    context.go('/login');
                  }
                },
              ),
              const SizedBox(height: 10),
              TextButton(
                onPressed: () => context.go('/register'),
                child: const Text('Create a new player account'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  bool _obscure = true;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final ok = await ref.read(authStateProvider.notifier).login(_emailCtrl.text, _passCtrl.text);
    if (!mounted) return;
    if (ok) {
      context.go('/home');
    } else {
      final err = ref.read(authStateProvider).error ?? 'Sign in failed';
      showPlayHubSnackBar(context, err, isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authStateProvider);
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(
        actions: [
          TextButton(onPressed: () => context.go('/home'), child: const Text('Browse Venues')),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: PlayHubColors.primary.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: const Icon(Icons.sports_tennis_rounded, color: PlayHubColors.primary, size: 30),
              ),
              const SizedBox(height: 20),
              Text('Welcome Back', style: tt.displaySmall),
              const SizedBox(height: 6),
              Text('Sign in with your PlayHub player account to manage bookings, tickets, and wallet.', style: tt.bodyMedium),
              const SizedBox(height: 28),
              TextFormField(
                controller: _emailCtrl,
                keyboardType: TextInputType.emailAddress,
                validator: PlayHubValidators.email,
                decoration: const InputDecoration(
                  labelText: 'Email Address',
                  prefixIcon: Icon(Icons.email_outlined),
                ),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _passCtrl,
                obscureText: _obscure,
                validator: PlayHubValidators.password,
                decoration: InputDecoration(
                  labelText: 'Password',
                  prefixIcon: const Icon(Icons.lock_outline_rounded),
                  suffixIcon: IconButton(
                    icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                    onPressed: () => setState(() => _obscure = !_obscure),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  TextButton(onPressed: () => context.push('/otp'), child: const Text('Verify OTP')),
                  TextButton(onPressed: () => context.push('/forgot-password'), child: const Text('Forgot Password?')),
                ],
              ),
              const SizedBox(height: 20),
              PlayHubPrimaryButton(
                label: 'Sign In',
                isLoading: auth.isBusy,
                onPressed: _submit,
              ),
              const SizedBox(height: 18),
              Center(
                child: TextButton(
                  onPressed: () => context.go('/register'),
                  child: const Text('New to PlayHub? Create Player Account'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  bool _obscure = true;

  @override
  void dispose() {
    _nameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final ok = await ref.read(authStateProvider.notifier).register(
          fullName: _nameCtrl.text,
          email: _emailCtrl.text,
          phoneNumber: _phoneCtrl.text,
          password: _passCtrl.text,
        );
    if (!mounted) return;
    if (ok) {
      context.go('/home');
    } else {
      showPlayHubSnackBar(context, ref.read(authStateProvider).error ?? 'Registration failed', isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authStateProvider);
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      appBar: AppBar(title: const Text('Create Account')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Join PlayHub', style: tt.headlineMedium),
              const SizedBox(height: 6),
              Text('Set up your athlete profile to unlock instant bookings and loyalty points.', style: tt.bodyMedium),
              const SizedBox(height: 24),
              TextFormField(
                controller: _nameCtrl,
                validator: (v) => PlayHubValidators.requiredField(v, label: 'Full name'),
                decoration: const InputDecoration(labelText: 'Full Name', prefixIcon: Icon(Icons.person_outline)),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _emailCtrl,
                keyboardType: TextInputType.emailAddress,
                validator: PlayHubValidators.email,
                decoration: const InputDecoration(labelText: 'Email Address', prefixIcon: Icon(Icons.email_outlined)),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                validator: (v) => PlayHubValidators.phone(v),
                decoration: const InputDecoration(labelText: 'Phone Number (Optional)', prefixIcon: Icon(Icons.phone_outlined)),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _passCtrl,
                obscureText: _obscure,
                validator: PlayHubValidators.password,
                decoration: InputDecoration(
                  labelText: 'Password (min 8 chars)',
                  prefixIcon: const Icon(Icons.lock_outline_rounded),
                  suffixIcon: IconButton(
                    icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                    onPressed: () => setState(() => _obscure = !_obscure),
                  ),
                ),
              ),
              const SizedBox(height: 24),
              PlayHubPrimaryButton(label: 'Create Account', isLoading: auth.isBusy, onPressed: _submit),
              const SizedBox(height: 14),
              Center(
                child: TextButton(
                  onPressed: () => context.go('/login'),
                  child: const Text('Already have an account? Sign In'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class OtpVerifyScreen extends ConsumerStatefulWidget {
  const OtpVerifyScreen({super.key});

  @override
  ConsumerState<OtpVerifyScreen> createState() => _OtpVerifyScreenState();
}

class _OtpVerifyScreenState extends ConsumerState<OtpVerifyScreen> {
  final _identifierCtrl = TextEditingController();
  final _codeCtrl = TextEditingController();
  bool _codeSent = false;
  bool _busy = false;

  @override
  void dispose() {
    _identifierCtrl.dispose();
    _codeCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendOtp() async {
    final id = _identifierCtrl.text.trim();
    if (id.isEmpty) {
      showPlayHubSnackBar(context, 'Enter email or phone number first', isError: true);
      return;
    }
    setState(() => _busy = true);
    try {
      await ref.read(customerRepoProvider).requestOtp(
            email: id.contains('@') ? id : null,
            phoneNumber: id.contains('@') ? null : id,
          );
      if (!mounted) return;
      setState(() => _codeSent = true);
      showPlayHubSnackBar(context, 'Verification code dispatched. Valid for 10 minutes.');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _verifyOtp() async {
    setState(() => _busy = true);
    try {
      await ref.read(customerRepoProvider).verifyOtp(_identifierCtrl.text.trim(), _codeCtrl.text.trim());
      if (!mounted) return;
      showPlayHubSnackBar(context, 'Contact verified successfully.');
      context.pop();
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('OTP Verification')),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Verify Email or Phone', style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 8),
            Text('Enter your registered email or mobile number to receive a one-time code.', style: Theme.of(context).textTheme.bodyMedium),
            const SizedBox(height: 24),
            TextField(
              controller: _identifierCtrl,
              decoration: const InputDecoration(labelText: 'Email or Phone Number', prefixIcon: Icon(Icons.verified_user_outlined)),
            ),
            if (_codeSent) ...[
              const SizedBox(height: 16),
              TextField(
                controller: _codeCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: '6-Digit Verification Code', prefixIcon: Icon(Icons.pin_outlined)),
              ),
            ],
            const SizedBox(height: 24),
            PlayHubPrimaryButton(
              label: _codeSent ? 'Verify Code' : 'Send OTP Code',
              isLoading: _busy,
              onPressed: _codeSent ? _verifyOtp : _sendOtp,
            ),
          ],
        ),
      ),
    );
  }
}

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _emailCtrl = TextEditingController();
  final _codeCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  bool _requested = false;
  bool _busy = false;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _codeCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  Future<void> _requestReset() async {
    if (PlayHubValidators.email(_emailCtrl.text) != null) {
      showPlayHubSnackBar(context, 'Enter a valid email address', isError: true);
      return;
    }
    setState(() => _busy = true);
    try {
      await ref.read(customerRepoProvider).requestOtp(email: _emailCtrl.text.trim(), purpose: 'PASSWORD_RESET');
      if (!mounted) return;
      setState(() => _requested = true);
      showPlayHubSnackBar(context, 'Password reset OTP sent to your email.');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _completeReset() async {
    if (PlayHubValidators.password(_passCtrl.text) != null) {
      showPlayHubSnackBar(context, 'New password must be at least 8 characters', isError: true);
      return;
    }
    setState(() => _busy = true);
    try {
      await ref.read(customerRepoProvider).resetPassword(_emailCtrl.text.trim(), _codeCtrl.text.trim(), _passCtrl.text);
      if (!mounted) return;
      showPlayHubSnackBar(context, 'Password reset successful. Sign in with your new password.');
      context.go('/login');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Reset Password')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Recover Account', style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 8),
            Text('Request a reset OTP code and choose a new secure password.', style: Theme.of(context).textTheme.bodyMedium),
            const SizedBox(height: 24),
            TextField(
              controller: _emailCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(labelText: 'Account Email', prefixIcon: Icon(Icons.email_outlined)),
            ),
            if (_requested) ...[
              const SizedBox(height: 16),
              TextField(
                controller: _codeCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Reset Code', prefixIcon: Icon(Icons.pin_outlined)),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _passCtrl,
                obscureText: true,
                decoration: const InputDecoration(labelText: 'New Password (min 8 chars)', prefixIcon: Icon(Icons.lock_reset_rounded)),
              ),
            ],
            const SizedBox(height: 24),
            PlayHubPrimaryButton(
              label: _requested ? 'Reset Password' : 'Send Reset Code',
              isLoading: _busy,
              onPressed: _requested ? _completeReset : _requestReset,
            ),
          ],
        ),
      ),
    );
  }
}
