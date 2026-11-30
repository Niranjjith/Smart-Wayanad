import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:smart_wayanad/pages/clinic_page.dart';
import 'package:smart_wayanad/pages/hospital_page.dart';

void main() {
  testWidgets('hospital directory filters official entries by area',
      (tester) async {
    await tester.pumpWidget(
      const MaterialApp(home: HospitalPage()),
    );

    expect(
      find.text('Government Hospital, Kainatty Kalpetta'),
      findsOneWidget,
    );
    expect(find.text('Iqra Hospital Sultan Bathery'), findsOneWidget);

    await tester.tap(find.byKey(const Key('directory-area-filter')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Kalpetta (Municipality)').last);
    await tester.pumpAndSettle();

    expect(
      find.text('Government Hospital, Kainatty Kalpetta'),
      findsOneWidget,
    );
    expect(find.text('Iqra Hospital Sultan Bathery'), findsNothing);
  });

  testWidgets('clinic page does not present the old unverified sample data',
      (tester) async {
    await tester.pumpWidget(
      const MaterialApp(home: ClinicPage()),
    );

    expect(find.text('Public map listings'), findsOneWidget);
    expect(find.text('City Care Clinic'), findsNothing);
    expect(find.text('LifeCare Medical Center'), findsNothing);
  });
}
