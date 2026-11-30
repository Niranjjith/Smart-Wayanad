import 'package:flutter/material.dart';

import 'local_directory_page.dart';

class HotelPage extends StatelessWidget {
  const HotelPage({super.key});

  @override
  Widget build(BuildContext context) {
    return const LocalDirectoryPage(
      category: LocalDirectoryCategory.hotels,
    );
  }
}
