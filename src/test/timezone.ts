// Les tests tournent dans le fuseau de la machine. Pour simuler un autre fuseau :
// TEST_TZ=Europe/Paris npm test   (ou npm run test:timezones pour en essayer plusieurs)
if (process.env.TEST_TZ) process.env.TZ = process.env.TEST_TZ;
