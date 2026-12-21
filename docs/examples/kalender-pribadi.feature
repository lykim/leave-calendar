@US-CAL-01 @TD-CAL-01
Feature: Kalender pribadi Staff
  Sebagai Staff, saya ingin melihat libur resmi saya pada bulan yang dipilih
  agar saya bisa merencanakan kegiatan tanpa melihat jadwal rekan.

  Background:
    Given anggota aktif berikut berada dalam tim Alpha
      | anggota | role  |
      | Rina    | Staff |
      | Dedi    | Staff |
    And jadwal resmi berikut tercatat dalam tanggal perusahaan
      | anggota | id    | mulai      | akhir      |
      | Rina    | J-101 | 2027-02-22 | 2027-03-14 |
      | Dedi    | J-102 | 2027-03-08 | 2027-03-28 |

  @AC-CAL-01
  Scenario Outline: <kasus> hanya jadwal sendiri yang beririsan dengan bulan pilihan
    Given saya masuk sebagai "<anggota>"
    When saya membuka kalender pribadi bulan "<bulan>"
    Then kalender menampilkan tepat <jumlah> jadwal resmi
    And daftar ID dari API kalender pribadi persis "<hasil>"
    And tidak ada agenda terpisah, timeline tim atau persentase tim

    Examples:
      | kasus  | anggota | bulan   | jumlah | hasil |
      | CAL-01 | Rina    | 2027-02 | 1      | J-101 |
      | CAL-02 | Rina    | 2027-03 | 1      | J-101 |
      | CAL-03 | Dedi    | 2027-03 | 1      | J-102 |
      | CAL-04 | Rina    | 2027-04 | 0      |       |

  @AC-CAL-02
  Scenario: Sesi dicabut sebelum memuat ulang kalender
    Given saya masuk sebagai "Rina"
    And saya membuka kalender pribadi bulan "2027-03"
    And sesi ini dicabut dari perangkat lain
    When saya memuat ulang kalender pribadi
    Then API mengembalikan status 401 dengan kode "UNAUTHENTICATED"
    And jadwal lama tidak lagi terlihat
