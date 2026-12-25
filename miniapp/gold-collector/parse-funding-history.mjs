// Offline parser for BingX public settled funding-rate history.
// Does not fetch, persist or declare coverage complete.
const finite = value => typeof value === "number" && Number.isFinite(value);
const nonBlank = value => typeof value === "string" && value.trim().length > 0;

export function parseBingXFundingHistory(input) {
  const { payload,symbol,receivedAt,captureId,requestedStartAt,requestedEndAt,limit=1000 }=input??{};
  if(!payload||Number(payload.code)!==0||!Array.isArray(payload.data))
    return {valid:false,errors:["BINGX_FUNDING_RESPONSE_INVALID"]};
  if(!nonBlank(symbol)||!nonBlank(captureId)||!finite(receivedAt)||
     !finite(requestedStartAt)||!finite(requestedEndAt)||requestedStartAt>requestedEndAt||
     !Number.isInteger(limit)||limit<1||limit>1000)
    return {valid:false,errors:["FUNDING_REQUEST_METADATA_INVALID"]};
  const errors=[];
  const seen=new Set();
  const records=[];
  for(const [index,row] of payload.data.entries()){
    const eventAt=Number(row?.fundingTime);
    const rate=Number(row?.fundingRate);
    const markPrice=Number(row?.markPrice);
    if(row?.symbol!==symbol||!finite(eventAt)||!finite(rate)||!finite(markPrice)||
       eventAt<requestedStartAt||eventAt>requestedEndAt||eventAt>receivedAt||markPrice<=0){
      errors.push(`FUNDING_ROW_INVALID:${index}`);
      continue;
    }
    if(seen.has(eventAt)){errors.push(`FUNDING_ROW_DUPLICATE:${eventAt}`);continue;}
    seen.add(eventAt);
    records.push({
      captureId:`${captureId}:${eventAt}`,
      sourceCaptureId:captureId,
      symbol,
      eventAt,
      rate,
      markPrice,
      capturedAt:receivedAt
    });
  }
  if(errors.length)return {valid:false,errors};
  records.sort((a,b)=>a.eventAt-b.eventAt);
  return {
    valid:true,
    symbol,
    source:"bingx_public_rest",
    endpoint:"/openApi/swap/v2/quote/fundingRate",
    captureId,
    capturedAt:receivedAt,
    requestedStartAt,
    requestedEndAt,
    records,
    mayBeTruncated:payload.data.length>=limit,
    coverageStatus:"UNVERIFIED",
    coverageComplete:false,
    note:"Successful parsing does not prove interval completeness; do not set fundingCoverage.complete until request bounds, pagination and expected settlement coverage are independently verified."
  };
}
