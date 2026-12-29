import {handleApi} from "../../../server/api-handler";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const handle=(req:Request)=>handleApi(req);
export const GET=handle,POST=handle,PATCH=handle,DELETE=handle;
