// İşlem mesajının 2,5 sn'lik zamanlayıcısı süit bittikten sonra ateşlenmesin.
afterAll(() => {
  const { act } = require('react-test-renderer');
  act(() => require('./src/store/messageStore').useMessageStore.getState().hide());
});
