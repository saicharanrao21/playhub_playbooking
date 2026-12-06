import 'package:flutter/material.dart';
import 'package:shared_design_tokens/shared_design_tokens.dart';

class PlayHubPrimaryButton extends StatelessWidget {
  final String label;
  final VoidCallback? onPressed;
  final bool isLoading;
  final IconData? icon;
  final Color? backgroundColor;

  const PlayHubPrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.isLoading = false,
    this.icon,
    this.backgroundColor,
  });

  @override
  Widget build(BuildContext context) {
    final bg = backgroundColor ?? Theme.of(context).colorScheme.primary;
    final fg = Theme.of(context).brightness == Brightness.dark ? PlayHubColors.darkBg : Colors.white;

    return SizedBox(
      width: double.infinity,
      height: 52,
      child: FilledButton(
        onPressed: isLoading ? null : onPressed,
        style: FilledButton.styleFrom(
          backgroundColor: bg,
          foregroundColor: fg,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(PlayHubSpacing.radiusMd),
          ),
        ),
        child: isLoading
            ? SizedBox(
                width: 22,
                height: 22,
                child: CircularProgressIndicator(
                  strokeWidth: 2.5,
                  color: fg,
                ),
              )
            : Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  if (icon != null) ...[
                    Icon(icon, size: 20),
                    const SizedBox(width: 8),
                  ],
                  Text(label, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                ],
              ),
      ),
    );
  }
}

class PlayHubStatusBadge extends StatelessWidget {
  final String label;
  final Color? color;

  const PlayHubStatusBadge({super.key, required this.label, this.color});

  Color _resolveColor() {
    if (color != null) return color!;
    switch (label.toUpperCase()) {
      case 'CONFIRMED':
      case 'ACTIVE':
      case 'APPROVED':
      case 'CAPTURED':
      case 'COMPLETED':
      case 'HEALTHY':
        return PlayHubColors.success;
      case 'PENDING':
      case 'UNDER_REVIEW':
      case 'SUBMITTED':
      case 'PROCESSING':
      case 'INITIATED':
        return PlayHubColors.warning;
      case 'CANCELLED':
      case 'REJECTED':
      case 'FAILED':
      case 'BANNED':
      case 'SUSPENDED':
      case 'NO_SHOW':
        return PlayHubColors.error;
      default:
        return PlayHubColors.info;
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = _resolveColor();
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: c.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(PlayHubSpacing.radiusPill),
        border: Border.all(color: c.withValues(alpha: 0.35)),
      ),
      child: Text(
        label.replaceAll('_', ' '),
        style: TextStyle(
          color: c,
          fontSize: 11,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.4,
        ),
      ),
    );
  }
}
