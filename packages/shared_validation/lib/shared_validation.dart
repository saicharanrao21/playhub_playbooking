library;

abstract final class PlayHubValidators {
  static final RegExp _emailRegex = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');
  static final RegExp _phoneRegex = RegExp(r'^[+]?[0-9\s\-]{8,16}$');
  static final RegExp _ifscRegex = RegExp(r'^[A-Z]{4}0[A-Z0-9]{6}$');
  static final RegExp _panRegex = RegExp(r'^[A-Z]{5}[0-9]{4}[A-Z]$');

  static String? requiredField(String? value, {String label = 'Field'}) {
    if (value == null || value.trim().isEmpty) {
      return '$label is required';
    }
    return null;
  }

  static String? email(String? value) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.isEmpty) return 'Email address is required';
    if (!_emailRegex.hasMatch(trimmed)) return 'Enter a valid email address';
    return null;
  }

  static String? password(String? value) {
    final v = value ?? '';
    if (v.isEmpty) return 'Password is required';
    if (v.length < 8) return 'Password must be at least 8 characters';
    return null;
  }

  static String? phone(String? value, {bool required = false}) {
    final trimmed = value?.trim() ?? '';
    if (trimmed.isEmpty) return required ? 'Phone number is required' : null;
    if (!_phoneRegex.hasMatch(trimmed)) return 'Enter a valid phone number';
    return null;
  }

  static String? positiveAmount(String? value, {String label = 'Amount', double min = 1}) {
    final parsed = double.tryParse((value ?? '').trim());
    if (parsed == null) return 'Enter a valid numeric $label';
    if (parsed < min) return '$label must be at least $min';
    return null;
  }

  static String? ifsc(String? value) {
    final trimmed = (value ?? '').trim().toUpperCase();
    if (trimmed.isEmpty) return 'IFSC code is required';
    if (!_ifscRegex.hasMatch(trimmed)) return 'Invalid IFSC code (e.g. HDFC0001234)';
    return null;
  }

  static String? pan(String? value) {
    final trimmed = (value ?? '').trim().toUpperCase();
    if (trimmed.isEmpty) return 'PAN number is required';
    if (!_panRegex.hasMatch(trimmed)) return 'Invalid PAN format (e.g. ABCDE1234F)';
    return null;
  }
}
