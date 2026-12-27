// base './' : 깃허브 페이지처럼 하위 주소에 올려도 자료를 찾는다
export default { base: './', optimizeDeps: { exclude: ['@0x62/jsbsim-wasm'] }, build: { target: 'esnext', chunkSizeWarningLimit: 3000 } };
