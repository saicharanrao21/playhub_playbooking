import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';
import 'package:shared_ui/shared_ui.dart';
import 'package:shared_validation/shared_validation.dart';
import '../../core/repositories/partner_repository.dart';
import '../../core/state/partner_providers.dart';

class PartnerSplashScreen extends ConsumerStatefulWidget {
  const PartnerSplashScreen({super.key});

  @override
  ConsumerState<PartnerSplashScreen> createState() => _PartnerSplashScreenState();
}

class _PartnerSplashScreenState extends ConsumerState<PartnerSplashScreen> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() async {
      await ref.read(partnerAuthProvider.notifier).restoreSession();
      if (!mounted) return;
      final auth = ref.read(partnerAuthProvider);
      if (auth.status != PartnerAuthStatus.authenticated) {
        context.go('/login');
      } else if (auth.activeMembership == null) {
        context.go('/onboarding');
      } else {
        context.go('/home');
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 82,
              height: 82,
              decoration: BoxDecoration(
                color: PlayHubColors.partnerAccent.withValues(alpha: 0.16),
                borderRadius: BorderRadius.circular(22),
                border: Border.all(color: PlayHubColors.partnerAccentBright, width: 1.5),
              ),
              child: const Icon(Icons.stadium_rounded, size: 40, color: PlayHubColors.partnerAccentBright),
            ),
            const SizedBox(height: 18),
            Text('PLAYHUB PARTNER', style: Theme.of(context).textTheme.headlineMedium),
            const SizedBox(height: 6),
            Text('Venue & Operations Command', style: Theme.of(context).textTheme.bodyMedium),
            const SizedBox(height: 28),
            const CircularProgressIndicator(color: PlayHubColors.partnerAccentBright),
          ],
        ),
      ),
    );
  }
}

class PartnerLoginScreen extends ConsumerStatefulWidget {
  const PartnerLoginScreen({super.key});

  @override
  ConsumerState<PartnerLoginScreen> createState() => _PartnerLoginScreenState();
}

class _PartnerLoginScreenState extends ConsumerState<PartnerLoginScreen> {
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
    final ok = await ref.read(partnerAuthProvider.notifier).login(_emailCtrl.text, _passCtrl.text);
    if (!mounted) return;
    if (ok) {
      final hasOrg = ref.read(partnerAuthProvider).activeMembership != null;
      context.go(hasOrg ? '/home' : '/onboarding');
    } else {
      showPlayHubSnackBar(context, ref.read(partnerAuthProvider).error ?? 'Login failed', isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(partnerAuthProvider);
    final tt = Theme.of(context).textTheme;
    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SizedBox(height: 24),
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: PlayHubColors.partnerAccent.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: const Icon(Icons.business_center_rounded, color: PlayHubColors.partnerAccentBright, size: 30),
                ),
                const SizedBox(height: 20),
                Text('Partner Workspace', style: tt.displaySmall),
                const SizedBox(height: 6),
                Text('Sign in with your venue owner, manager, or gate staff credentials.', style: tt.bodyMedium),
                const SizedBox(height: 28),
                TextFormField(
                  controller: _emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  validator: PlayHubValidators.email,
                  decoration: const InputDecoration(labelText: 'Partner Email', prefixIcon: Icon(Icons.email_outlined)),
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
                const SizedBox(height: 24),
                PlayHubPrimaryButton(label: 'Sign In to Workspace', isLoading: auth.isBusy, onPressed: _submit),
                const SizedBox(height: 16),
                Center(
                  child: TextButton(
                    onPressed: () => context.go('/register'),
                    child: const Text('New venue partner? Register & Onboard'),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class PartnerRegisterScreen extends ConsumerStatefulWidget {
  const PartnerRegisterScreen({super.key});

  @override
  ConsumerState<PartnerRegisterScreen> createState() => _PartnerRegisterScreenState();
}

class _PartnerRegisterScreenState extends ConsumerState<PartnerRegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _passCtrl = TextEditingController();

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
    final ok = await ref.read(partnerAuthProvider.notifier).register(
          fullName: _nameCtrl.text,
          email: _emailCtrl.text,
          phoneNumber: _phoneCtrl.text,
          password: _passCtrl.text,
        );
    if (!mounted) return;
    if (ok) {
      context.go('/onboarding');
    } else {
      showPlayHubSnackBar(context, ref.read(partnerAuthProvider).error ?? 'Registration failed', isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(partnerAuthProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Partner Registration')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: Form(
          key: _formKey,
          child: Column(
            children: [
              TextFormField(
                controller: _nameCtrl,
                validator: (v) => PlayHubValidators.requiredField(v, label: 'Full name'),
                decoration: const InputDecoration(labelText: 'Owner / Manager Name'),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _emailCtrl,
                validator: PlayHubValidators.email,
                decoration: const InputDecoration(labelText: 'Business Email'),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _phoneCtrl,
                validator: (v) => PlayHubValidators.phone(v, required: true),
                decoration: const InputDecoration(labelText: 'Mobile Number'),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _passCtrl,
                obscureText: true,
                validator: PlayHubValidators.password,
                decoration: const InputDecoration(labelText: 'Password (min 8 chars)'),
              ),
              const SizedBox(height: 24),
              PlayHubPrimaryButton(label: 'Continue to KYC Onboarding', isLoading: auth.isBusy, onPressed: _submit),
            ],
          ),
        ),
      ),
    );
  }
}

class PartnerOnboardingWizardScreen extends ConsumerStatefulWidget {
  const PartnerOnboardingWizardScreen({super.key});

  @override
  ConsumerState<PartnerOnboardingWizardScreen> createState() => _PartnerOnboardingWizardScreenState();
}

class _PartnerOnboardingWizardScreenState extends ConsumerState<PartnerOnboardingWizardScreen> {
  final _formKey = GlobalKey<FormState>();
  final _orgCtrl = TextEditingController();
  final _displayCtrl = TextEditingController();
  final _legalCtrl = TextEditingController();
  final _panCtrl = TextEditingController();
  final _gstCtrl = TextEditingController();
  final _holderCtrl = TextEditingController();
  final _accCtrl = TextEditingController();
  final _ifscCtrl = TextEditingController();
  final _bankCtrl = TextEditingController();
  bool _submitting = false;

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _submitting = true);
    try {
      await ref.read(partnerRepoProvider).onboardPartner(
            organizationName: _orgCtrl.text,
            displayName: _displayCtrl.text,
            legalName: _legalCtrl.text,
            panNumber: _panCtrl.text,
            gstNumber: _gstCtrl.text,
            accountHolderName: _holderCtrl.text,
            accountNumber: _accCtrl.text,
            ifscCode: _ifscCtrl.text,
            bankName: _bankCtrl.text,
          );
      await ref.read(partnerAuthProvider.notifier).refreshProfile();
      if (!mounted) return;
      showPlayHubSnackBar(context, 'Organization submitted for KYC verification!');
      context.go('/home');
    } catch (e) {
      if (mounted) showPlayHubSnackBar(context, e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Partner KYC Onboarding')),
      body: SingleChildScrollView(
        padding: PlayHubSpacing.pagePadding,
        child: Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Organization & Tax Compliance', style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 12),
              TextFormField(controller: _orgCtrl, validator: (v) => PlayHubValidators.requiredField(v, label: 'Organization name'), decoration: const InputDecoration(labelText: 'Organization Name')),
              const SizedBox(height: 12),
              TextFormField(controller: _displayCtrl, validator: (v) => PlayHubValidators.requiredField(v, label: 'Brand name'), decoration: const InputDecoration(labelText: 'Brand Display Name')),
              const SizedBox(height: 12),
              TextFormField(controller: _legalCtrl, validator: (v) => PlayHubValidators.requiredField(v, label: 'Legal name'), decoration: const InputDecoration(labelText: 'Registered Legal Entity')),
              const SizedBox(height: 12),
              TextFormField(controller: _panCtrl, validator: PlayHubValidators.pan, decoration: const InputDecoration(labelText: 'PAN Number (ABCDE1234F)')),
              const SizedBox(height: 12),
              TextFormField(controller: _gstCtrl, decoration: const InputDecoration(labelText: 'GSTIN (Optional)')),
              const SizedBox(height: 22),
              Text('Settlement Bank Account', style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 12),
              TextFormField(controller: _holderCtrl, validator: (v) => PlayHubValidators.requiredField(v, label: 'Account holder'), decoration: const InputDecoration(labelText: 'Account Holder Name')),
              const SizedBox(height: 12),
              TextFormField(controller: _accCtrl, validator: (v) => PlayHubValidators.requiredField(v, label: 'Account number'), decoration: const InputDecoration(labelText: 'Account Number')),
              const SizedBox(height: 12),
              TextFormField(controller: _ifscCtrl, validator: PlayHubValidators.ifsc, decoration: const InputDecoration(labelText: 'IFSC Code (e.g. HDFC0001234)')),
              const SizedBox(height: 12),
              TextFormField(controller: _bankCtrl, validator: (v) => PlayHubValidators.requiredField(v, label: 'Bank name'), decoration: const InputDecoration(labelText: 'Bank Name')),
              const SizedBox(height: 24),
              PlayHubPrimaryButton(label: 'Submit Organization & KYC', isLoading: _submitting, onPressed: _submit),
            ],
          ),
        ),
      ),
    );
  }
}
