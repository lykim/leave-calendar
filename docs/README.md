# Rotasi kerja dan libur · Baseline domain 1.2

19 Desember 2026 · Satu perusahaan · Android dan browser

Tujuan produk adalah membantu karyawan merencanakan libur dan membantu manajemen menjaga ketersediaan personel. Sistem menghitung risiko dan mencatat keputusan manusia.

1. [Aturan bisnis, termasuk alokasi kredit dan cakupan tim Q96–Q97](aturan.md)
2. [Simulasi, persetujuan peserta dan keputusan Q82–Q95](simulasi.md)
3. [Subdomain dan bounded context](domain.md) · [Glosarium aktor dan Ubiquitous Language](glosarium.md) · [Context Map](context-map.md)
4. [Prioritas MVP dan skenario penerimaan](mvp.md)
5. [TD-ORG · Keputusan pemilik dan konsensus usulan Organization](organization.md)
6. [TD-02 · Identity & Access, undangan dan pencabutan akses](identity-access.md)
7. [TD-03 · Work Rotation, perhitungan siklus dan koreksi](work-rotation.md)
8. [TD-04 · Rotation Ledger, transaksi dan peninjauan saldo](rotation-ledger.md)
9. [TD-05 · Leave Management, pengajuan dan perubahan jadwal resmi](leave-management.md)
10. [TD-06 · Approval Workflow, kewenangan dan keputusan bertingkat](approval-workflow.md)
11. [TD-07 · Team Availability, risiko harian dan peninjauan peringatan](team-availability.md)
12. [TD-08 · Rotation Planning, generator dan penerapan tawaran](rotation-planning.md)
13. [TD-09 · Leave Calendar, tampilan jadwal dan batas akses](leave-calendar.md)
14. [TD-10 · Notification, penerima dan pengingat](notification.md)
15. [Audit lintas konteks · Skenario integrasi dan keputusan XC-01–05](audit-lintas-konteks.md)
16. [ADR-001 · Arsitektur backend MVP](adr-001.md) · CONFIRMED
17. [ADR-002 · Struktur proyek dan kontrak API](adr-002.md) · CONFIRMED
18. [Draf OpenAPI · Jadwal resmi pribadi](../contracts/openapi.json)
19. [ADR-003 · PostgreSQL atau MySQL InnoDB](adr-003.md) · CONFIRMED
20. [ADR-004 · Teknologi backend](adr-004.md) · CONFIRMED
21. [ADR-005 · Frontend Android dan browser](adr-005.md) · CONFIRMED
22. [ADR-006 · Transaksi dan konkurensi](adr-006.md) · CONFIRMED
23. [ADR-007 · Domain events dan transactional outbox](adr-007.md) · CONFIRMED
24. [ADR-008 · Autentikasi dan otorisasi](adr-008.md) · CONFIRMED
25. [ADR-009 · Strategi pengujian dan Definition of Done](adr-009.md) · CONFIRMED
26. [Format perencanaan dan review sprint](sprint-template.md) serta [contoh Gherkin kalender](examples/kalender-pribadi.feature)
27. [ADR-010 · Deployment, infrastruktur dan CI/CD](adr-010.md) · CONFIRMED
28. [ADR-011 · Alur sprint, Kanban dan review perubahan](adr-011.md) · CONFIRMED
29. [Audit konsistensi arsitektur · ADR-001 sampai ADR-011](audit-arsitektur.md)
30. [Agent Collaboration Model](agent-collaboration.md) · Kedudukan sejajar T1 dan T2 CONFIRMED, rincian penugasan PROPOSED

Aturan berlabel CONFIRMED berasal dari keputusan pemilik produk. PROPOSED menandai rancangan teknis atau interpretasi yang masih perlu diuji. OPEN berarti keputusan belum tersedia. SUPERSEDED menandai usulan lama yang diganti. Bila merevisi keputusan, simpan ID lama dan tautkan penggantinya.

Cakupan dokumen ini adalah ringkasan keputusan dan contoh uji. PostgreSQL telah disetujui. Backend menggunakan Rust, Axum, Tokio dan SQLx.
