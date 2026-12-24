-- BingX linear USDT-M GOLD quantities are already in base-asset coin units.
-- Preserve the raw exchange "size" field separately and normalize the multiplier
-- used by notional, fee and PnL formulas to 1.0. Correct any earlier stored rows.
ALTER TABLE contract_specs ADD COLUMN exchange_size REAL NOT NULL DEFAULT 1 CHECK (exchange_size > 0);
ALTER TABLE contract_specs_history ADD COLUMN exchange_size REAL NOT NULL DEFAULT 1 CHECK (exchange_size > 0);

UPDATE contract_specs
SET exchange_size = contract_size,
    contract_size = 1.0;

UPDATE contract_specs_history
SET exchange_size = contract_size,
    contract_size = 1.0;
