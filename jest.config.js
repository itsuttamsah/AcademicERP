export default {
  testEnvironment: "node",
  roots: ["<rootDir>/backend/tests"],
  transform: {},
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1'
  }
};
