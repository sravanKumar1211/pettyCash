import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  wallet: null,
  ledger: [],
  loading: false,
  error: null,
};

const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    setWalletData: (state, action) => {
      state.wallet = action.payload.wallet;
      if (action.payload.ledger) {
        state.ledger = action.payload.ledger;
      }
    },
    setWalletLoading: (state, action) => {
      state.loading = action.payload;
    },
    setWalletError: (state, action) => {
      state.error = action.payload;
    },
  },
});

export const { setWalletData, setWalletLoading, setWalletError } = walletSlice.actions;
export default walletSlice.reducer;
