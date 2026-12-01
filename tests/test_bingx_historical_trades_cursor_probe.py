from scripts.bingx_historical_trades_cursor_probe import (
    classify_id_order,
    decode_ws_message,
    extract_trade_rows,
)


def test_extract_trade_rows_preserves_large_string_ids():
    payload = {"code": 0, "data": [{"id": "2106395788706476032", "price": "1"}]}
    rows = extract_trade_rows(payload)
    assert rows[0]["id"] == "2106395788706476032"
    assert isinstance(rows[0]["id"], str)


def test_extract_trade_rows_rejects_bad_envelope_and_ignores_invalid_ids():
    import pytest

    with pytest.raises(ValueError):
        extract_trade_rows({"code": 109400, "msg": "bad request"})
    assert extract_trade_rows({"code": 0, "data": [{"id": "not-an-id"}, {}]}) == []


def test_extract_trade_rows_accepts_nested_data_envelope():
    assert extract_trade_rows({"code": 0, "data": {"data": [{"id": "123"}]}})[0]["id"] == "123"


def test_id_order_classification_is_descriptive():
    assert classify_id_order(["1", "2", "3"]) == "strictly_increasing"
    assert classify_id_order(["3", "2", "1"]) == "strictly_decreasing"
    assert classify_id_order(["1", "1", "2"]) == "nondecreasing_with_duplicates"
    assert classify_id_order(["1", "3", "2"]) == "mixed"
    assert classify_id_order(["1"]) == "insufficient_rows"


def test_decode_ws_message_handles_text_and_gzip():
    import gzip

    assert decode_ws_message('{"code":0}') == '{"code":0}'
    assert decode_ws_message(gzip.compress(b'{"code":0}')) == '{"code":0}'
