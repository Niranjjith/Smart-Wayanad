import 'package:flutter_test/flutter_test.dart';
import 'package:smart_wayanad/main.dart';

void main() {
  testWidgets('application starts on the Smart Wayanad welcome screen',
      (tester) async {
    await tester.pumpWidget(const SmartWayanadApp());

    expect(find.text('Get Started'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
