import 'package:flutter/material.dart';

import 'local_directory_page.dart';

class TaxiPage extends StatelessWidget {
  const TaxiPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const LocalDirectoryPage(
      category: LocalDirectoryCategory.taxis,
    );
  }
}
