import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:smart_wayanad/pages/home_page.dart';

void main() {
  testWidgets('home navigation switches between the five main sections',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      const MaterialApp(
        home: HomePage(user: {'name': 'Test Citizen'}),
      ),
    );

    final navigation = find.byType(NavigationBar);
    expect(tester.widget<NavigationBar>(navigation).destinations, hasLength(5));

    const sizes = [
      Size(390, 844),
      Size(768, 1024),
      Size(1366, 768),
    ];
    for (final size in sizes) {
      tester.view.physicalSize = size;
      await tester.pump();
      expect(tester.takeException(), isNull, reason: 'Home overflow at $size');
    }

    await tester.tap(find.text('Explore'));
    await tester.pump();

    expect(tester.widget<NavigationBar>(navigation).selectedIndex, 1);
    for (final size in sizes) {
      tester.view.physicalSize = size;
      await tester.pump();
      expect(
        tester.takeException(),
        isNull,
        reason: 'Explore overflow at $size',
      );
    }
  });
}
