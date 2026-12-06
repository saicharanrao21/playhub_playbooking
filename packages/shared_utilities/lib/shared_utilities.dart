library;

import 'package:intl/intl.dart';

abstract final class PlayHubFormatters {
  static final NumberFormat _inr = NumberFormat.currency(
    locale: 'en_IN',
    symbol: '₹',
    decimalDigits: 0,
  );

  static final NumberFormat _inrExact = NumberFormat.currency(
    locale: 'en_IN',
    symbol: '₹',
    decimalDigits: 2,
  );

  static String currency(num? amount, {bool exact = false}) {
    final val = amount ?? 0;
    return exact ? _inrExact.format(val) : _inr.format(val);
  }

  static String shortDate(DateTime? dt) {
    if (dt == null) return '-';
    return DateFormat('EEE, d MMM').format(dt.toLocal());
  }

  static String timeSlot(DateTime? start, DateTime? end) {
    if (start == null) return '-';
    final s = DateFormat('h:mm a').format(start.toLocal());
    if (end == null) return s;
    final e = DateFormat('h:mm a').format(end.toLocal());
    return '$s - $e';
  }

  static String dateTimeFull(DateTime? dt) {
    if (dt == null) return '-';
    return DateFormat('d MMM yyyy, h:mm a').format(dt.toLocal());
  }

  static double toDouble(dynamic value, {double fallback = 0.0}) {
    if (value == null) return fallback;
    if (value is num) return value.toDouble();
    return double.tryParse(value.toString()) ?? fallback;
  }

  static int toInt(dynamic value, {int fallback = 0}) {
    if (value == null) return fallback;
    if (value is int) return value;
    if (value is num) return value.toInt();
    return int.tryParse(value.toString()) ?? fallback;
  }
}
