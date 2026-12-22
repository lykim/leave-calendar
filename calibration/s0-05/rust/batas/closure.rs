// Masukan alat CC saja (tidak dikompilasi): closure CC 2 dan CC 3.
fn closure_bercabang() {
    let _dua = |a: bool, b: bool| a && b;
    let _tiga = |a: bool, b: bool, c: bool| a && b || c;
}
