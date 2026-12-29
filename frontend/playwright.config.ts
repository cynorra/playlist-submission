import {defineConfig} from "@playwright/test";
export default defineConfig({testDir:"./tests",workers:1,timeout:45000,use:{baseURL:"http://127.0.0.1:3000",headless:true,launchOptions:{executablePath:process.env.CHROMIUM_PATH||undefined,args:["--no-sandbox"]}},reporter:"list"});
