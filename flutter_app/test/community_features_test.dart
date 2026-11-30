import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:smart_wayanad/pages/lost_found_page.dart';
import 'package:smart_wayanad/pages/waste_collection_page.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets('waste page opens a validated missed-pickup report form',
      (tester) async {
    await tester.pumpWidget(
      const MaterialApp(home: WasteCollectionPage()),
    );
    await tester.pumpAndSettle();

    expect(find.text('Waste Collection Updates'), findsOneWidget);
    await tester.tap(find.text('Report missed pickup'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Submit report'));
    await tester.pumpAndSettle();

    expect(find.text('Please fill in all required fields.'), findsOneWidget);
  });

  testWidgets('lost-and-found page requires report details', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(home: LostFoundPage()),
    );
    await tester.pumpAndSettle();

    expect(find.text('Lost & Found'), findsOneWidget);
    await tester.tap(find.text('Create a report'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Submit report'));
    await tester.pumpAndSettle();

    expect(find.text('Please fill in all required fields.'), findsOneWidget);
  });
}
