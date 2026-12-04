import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

const numericValue=(value:unknown):number|undefined=>{
  if(typeof value==='number'&&Number.isFinite(value))return value;
  if(typeof value!=='string')return undefined;
  if(value==='-'||value==='—'||value==='–')return 0;
  const cleaned=value.replace(/,/g,'').replace(/[$€£¥]/g,'').replace(/\s/g,'').trim();
  if(!cleaned)return undefined;
  const negative=/^\(.*\)$/.test(cleaned)||/^\[.*\]$/.test(cleaned);
  const number=Number(cleaned.replace(/[()%\[\]]/g,'').trim());
  if(!Number.isFinite(number))return undefined;
  return negative?-Math.abs(number):number;
};

const normalize=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,' ').replace(/\s+/g,' ').trim();

const aliases:Record<string,string[]>={
  grossSales:['net sales','net revenue','revenue','sales revenue','total revenue','gross sales','revenues','total sales','sales','product sales','service sales','subscription sales','advertising sales'],
  returns:['sales returns','returns and allowances','sales returns and allowances','returns'],
  discounts:['sales discounts','discounts','trade discounts'],
  cogs:['cost of goods sold','cost of sales','cost of revenue','cogs','cost of products sold','cost of services','cost of products','cost of fulfillment','fulfillment costs'],
  operatingExpenses:['operating expenses','operating expense','selling and administrative expenses','selling general and administrative','sg&a','administrative expenses','total operating expenses','selling expenses'],
  da:['depreciation and amortization','depreciation','amortization','d&a','depreciation expense','depreciation and amortisation'],
  otherOperatingIncome:['other operating income','other income operating','other operating revenue'],
  nonOperatingIncome:['other income','non operating income','non-operating income','interest and other income'],
  interestExpense:['interest expense','interest expenses','finance costs','interest on debt','net interest expense'],
  taxExpense:['income tax expense','tax expense','provision for income taxes','income taxes','income tax','current and deferred tax'],
  operatingCashFlow:['cash flow from operating activities','net cash from operating activities','operating cash flow','cash from operations','net cash provided by operating activities','net cash provided used in operating activities','net cash generated from operating activities'],
  investingCashFlow:['cash flow from investing activities','net cash from investing activities','investing cash flow','cash from investing activities','net cash used in investing activities','net cash provided by investing activities'],
  financingCashFlow:['cash flow from financing activities','net cash from financing activities','financing cash flow','cash from financing activities','net cash used in financing activities','net cash provided by financing activities'],
  debtServicePayments:['debt service payments','total debt payments','debt service','principal repayments','repayment of borrowings','repayment of debt','principal and interest payments','debt principal repayments'],
  capex:['capital expenditures','capital expenditure','capex','purchase of property plant and equipment','purchase of ppe','payments for property and equipment','capital spending','purchase of fixed assets','additions to property plant and equipment'],
  cash:['cash and cash equivalents','cash & cash equivalents','cash equivalents','cash'],
  receivables:['accounts receivable','trade receivables','trade and other receivables','net receivables','receivables','notes receivable'],
  inventory:['inventories','inventory','stock in trade'],
  otherCurrentAssets:['other current assets','other short term assets','prepaid expenses','prepayments'],
  ppe:['property plant and equipment','property and equipment','net property plant and equipment','net pp&e','fixed assets','plant property and equipment'],
  otherNonCurrentAssets:['other non current assets','other non-current assets','other long term assets','intangible assets','goodwill','deferred tax assets'],
  payables:['accounts payable','trade payables','trade and other payables','accrued expenses','payables'],
  shortDebt:['short term debt','short-term debt','current portion of long term debt','current portion of debt','current debt','bank overdrafts'],
  otherCurrentLiabilities:['other current liabilities','other short term liabilities','accrued liabilities','customer deposits','current lease liabilities'],
  longDebt:['long term debt','long-term debt','non current debt','non-current debt','long term borrowings','term debt','bonds payable'],
  otherNonCurrentLiabilities:['other non current liabilities','other non-current liabilities','deferred revenue','non current liabilities','non-current liabilities','deferred tax liabilities','long term lease liabilities'],
  shareCapital:['share capital','common stock','ordinary share capital','paid in capital','paid-in capital','capital stock','common shares'],
  retainedEarnings:['retained earnings','accumulated deficit','accumulated losses'],
  otherEquity:['other equity','other comprehensive income','accumulated other comprehensive income','additional paid in capital'],
  beginningCash:['beginning cash','opening cash','cash at beginning of period','cash beginning of period'],
  reportedCurrentAssets:['total current assets','current assets'],
  reportedCurrentLiabilities:['total current liabilities','current liabilities'],
  reportedTotalAssets:['total assets'],
  reportedTotalLiabilities:['total liabilities'],
  reportedTotalEquity:['total equity','total shareholders equity','total stockholders equity','shareholders equity','stockholders equity','owners equity','total owners equity'],
  reportedInterestBearingDebt:['interest bearing debt','total debt','total borrowings','short term debt','short-term debt','long term debt','long-term debt','borrowings'],
  sharesOutstanding:['shares outstanding','outstanding shares','weighted average shares','common shares outstanding'],
  marketPricePerShare:['market price per share','share price','stock price','market value per share'],
  dividendsPerShare:['dividends per share','dividend per share'],
  priorRevenue:['prior year revenue','previous year revenue','prior year sales','previous year sales','comparative revenue'],
  priorGrossProfit:['prior year gross profit','previous year gross profit'],
  priorOperatingProfit:['prior year operating profit','previous year operating profit','prior year operating income'],
  priorNetProfit:['prior year net profit','previous year net profit','prior year net income','previous year net income'],
  priorAssets:['prior year assets','previous year assets','prior year total assets'],
  priorLiabilities:['prior year liabilities','previous year liabilities','prior year total liabilities'],
  priorOperatingCashFlow:['prior year operating cash flow','previous year operating cash flow'],
  reportedOperatingProfit:['operating income','income from operations','operating profit','profit from operations','income loss from operations'],
  reportedNetProfit:['net income','net earnings','net profit','profit for the period','consolidated net income','net income attributable to parent','net income attributable to common stockholders'],
};

function extractTextRows(text:string):Record<string,number>{
  const result:Record<string,number>={};
  const lines=text.split(/\r?\n|\t|\|/).map(v=>v.trim()).filter(Boolean);
  const entries=Object.entries(aliases).sort((a,b)=>{
    const bLength=Math.max(...b[1].map(name=>normalize(name).length));
    const aLength=Math.max(...a[1].map(name=>normalize(name).length));
    return bLength-aLength;
  });

  function plausibleValues(candidate:string):number[]{
    const matches=candidate.match(/(?:[$€£¥]\s*)?(?:\(?[-+]?\d{1,3}(?:,\d{3})*(?:\.\d+)?\)?|[-+]?\.\d+)/g)??[];
    return matches.map(value=>numericValue(value.trim())).filter((value):value is number=>value!==undefined)
      .filter(value=>!(Number.isInteger(value)&&Math.abs(value)>=1900&&Math.abs(value)<=2100));
  }

  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    const lineNormalized=normalize(line);
    for(const [field,names] of entries){
      if(result[field]!==undefined)continue;
      const found=names.find(name=>lineNormalized===normalize(name)||lineNormalized.startsWith(normalize(name)+' ')||lineNormalized.includes(normalize(name)));
      if(!found)continue;

      const candidates=[line,...(i+1<lines.length?[lines[i+1],lines[i+2]??'']:[])];
      for(const candidate of candidates){
        const values=plausibleValues(candidate);
        if(values.length){result[field]=values[0];break}
      }
    }
  }
  return result;
}

function humanizeKey(key:string):string{
  return key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_-]+/g,' ').toLowerCase();
}

function extractJson(value:unknown):Record<string,number>{
  const rows:string[]=[];
  const walk=(item:unknown,prefix='')=>{
    if(item===null||item===undefined)return;
    if(typeof item==='number'||typeof item==='string'){
      if(prefix)rows.push(`${humanizeKey(prefix)} ${String(item)}`);
      return;
    }
    if(Array.isArray(item)){item.forEach(entry=>walk(entry,prefix));return}
    if(typeof item==='object'){
      for(const [key,nested] of Object.entries(item as Record<string,unknown>)){
        const next=prefix?`${prefix} ${humanizeKey(key)}`:humanizeKey(key);
        if(typeof nested==='number'||typeof nested==='string')rows.push(`${next} ${String(nested)}`);
        else walk(nested,next);
      }
    }
  };
  walk(value);
  return extractTextRows(rows.join('\n'));
}

async function recognizeImage(buffer:Buffer, mime:string):Promise<string>{
  const {createWorker}=await import('tesseract.js');
  const worker=await createWorker('eng');
  try{
    const result=await worker.recognize(buffer,{},{text:true});
    return result.data.text;
  }finally{await worker.terminate()}
}

async function recognizePdf(buffer:Buffer):Promise<string>{
  const {pdf}=await import('pdf-to-img');
  const document=await pdf(buffer,{scale:2});
  const pages:string[]=[];
  for await(const image of document){pages.push(await recognizeImage(Buffer.from(image),'image/png'))}
  return pages.join('\n');
}

function detectStatementTypes(fields:Record<string,number>):string[]{
  const incomeFields=new Set(['grossSales','returns','discounts','cogs','operatingExpenses','da','interestExpense','taxExpense','otherOperatingIncome','nonOperatingIncome','reportedOperatingProfit','reportedNetProfit','priorRevenue','priorGrossProfit','priorOperatingProfit','priorNetProfit']);
  const balanceFields=new Set(['cash','receivables','inventory','otherCurrentAssets','ppe','otherNonCurrentAssets','payables','shortDebt','otherCurrentLiabilities','longDebt','otherNonCurrentLiabilities','shareCapital','retainedEarnings','otherEquity','reportedCurrentAssets','reportedCurrentLiabilities','reportedTotalAssets','reportedTotalLiabilities','reportedTotalEquity','reportedInterestBearingDebt','priorAssets','priorLiabilities','sharesOutstanding','marketPricePerShare','dividendsPerShare']);
  const cashFlowFields=new Set(['operatingCashFlow','investingCashFlow','financingCashFlow','capex','beginningCash','priorOperatingCashFlow','debtServicePayments']);
  return ([['Income statement',incomeFields],['Balance sheet',balanceFields],['Cash flow statement',cashFlowFields]] as const)
    .filter(([,keys])=>Object.keys(fields).some(key=>keys.has(key)))
    .map(([name])=>name);
}

function extractCompanyName(text:string,filename:string,original?:unknown):string|undefined{
  if(original&&typeof original==='object'){
    const walk=(item:unknown):unknown=>{
      if(!item||typeof item!=='object')return undefined;
      for(const [key,value] of Object.entries(item as Record<string,unknown>)){
        const normalized=normalize(key);
        if(/^(company name|company|legal entity name|issuer name|entity name|organization name)$/.test(normalized)&&typeof value==='string'&&value.trim())return value.trim();
        if(value&&typeof value==='object'){const nested=walk(value);if(nested)return nested}
      }
      return undefined;
    };
    const found=walk(original);if(typeof found==='string')return found;
  }

  const lines=text.split(/\r?\n/).map(line=>line.replace(/\s+/g,' ').trim()).filter(Boolean);
  const explicit=lines.find(line=>/^\s*(company name|company|legal entity|issuer|entity)\s*[:\-]/i.test(line));
  if(explicit){const value=explicit.split(/[:\-]/).slice(1).join(':').trim();if(value)return value}

  const suffix=/\b(?:incorporated|inc|corporation|corp|company|co|limited|ltd|plc|llc|holdings|group|partners|partnership)\b/i;
  const candidate=lines.find(line=>{
    if(line.length<3||line.length>100)return false;
    if(/^(income statement|balance sheet|cash flow|consolidated|statement of|for the|as of|year ended|period ended|unaudited|audited|revenue|assets|liabilities|equity)/i.test(line))return false;
    return suffix.test(line)||/\bannual report\b/i.test(line);
  });
  if(candidate)return candidate.replace(/\bannual report\b/gi,'').replace(/[—|-].*$/,'').trim();

  const reportTitle=lines.find(line=>/\bannual report\b/i.test(line)||/\bfinancial statements\b/i.test(line));
  if(reportTitle){const name=reportTitle.replace(/\b(?:annual report|financial statements|consolidated|and notes|of)\b/gi,' ').replace(/\s+/g,' ').replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g,'').trim();if(name&&name.length>=3&&name.length<=100)return name}

  const base=filename.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').replace(/[-]+/g,' ').replace(/\b(?:financial|statements?|annual|report|quarterly|q[1-4])\b/gi,' ').replace(/\s+/g,' ').trim();
  return base.length>=3?base:'';
}

function cleanExtractedCompanyName(value:string):string|undefined{
  let name=value.replace(/\.(xlsx|xls|csv)$/i,'').replace(/[_-]+/g,' ').replace(/\b(?:sec|financials?|statements?|annual|report|quarterly|q[1-4])\b/gi,' ').replace(/\s+/g,' ').trim();
  name=name.replace(/^(?:the\s+)?company\s*[:\-]?\s*/i,'').trim();
  if(!name||name.length<2||/^(unknown|unnamed|data|financial|statement|table)$/i.test(name))return undefined;
  return name;
}

const normalizeReportYear=(year:number):number=>year===2206?2026:year===2207?2027:year;

function extractWorkbookFields(workbook:XLSX.WorkBook,selectedYear?:number):{fields:Record<string,number>;companyName?:string;year?:number;industry?:string;sheets:string[];periods:number[];scale:string}{
  const fields:Record<string,number>={};
  const allText:string[]=[];
  const periods=new Set<number>();
  let companyName:string|undefined;
  let scale='reported units';

  const metadataName=[workbook.Props?.Title,workbook.Props?.Subject].map(value=>typeof value==='string'?value.trim():'').find(Boolean);

  for(const sheetName of workbook.SheetNames){
    allText.push(sheetName);
    const rows=XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName],{header:1,raw:true,defval:''}) as unknown[][];

    for(const row of rows){
      const rowText=row.map(value=>String(value??'')).join(' ');
      allText.push(rowText);

      const scaleMatch=rowText.match(/(?:in|amounts\s+in)\s+(millions|thousands|billions)/i);
      if(scaleMatch?.[1])scale=`${scaleMatch[1]} of currency units`;

      const yearCells=row.map(value=>String(value??'').match(/\b((?:19|20|21|22)\d{2})\b/)?.[1]).filter((year):year is string=>Boolean(year));
      if(yearCells.length>=2){for(const yearText of yearCells){const rawYear=Number(yearText);const year=normalizeReportYear(rawYear);if(year>=1980&&year<=2027)periods.add(year)}}

      const companyMatch=rowText.match(/(?:company|entity|issuer|registrant)\s*(?:name)?\s*[:\-]\s*(.+)/i);
      if(companyMatch?.[1]&&!companyName){
        const candidate=companyMatch[1].replace(/\b(?:incorporated|inc|corporation|corp|company|co|limited|ltd|plc|llc)\b.*$/i,'').trim();
        if(candidate)companyName=candidate;
      }

      const legalNameMatch=rowText.match(/\b((?:[A-Z][A-Za-z0-9&.,' -]{2,80})\b(?:Inc\.?|Corporation|Corp\.?|Ltd\.?|LLC|PLC|N\.V\. |S\.A\.))\b/i);
      if(legalNameMatch?.[1]&&!companyName){
        const candidate=legalNameMatch[1].replace(/\s+/g,' ').trim();
        if(candidate.length>=3&&candidate.length<=120&&!/consolidated|statement|balance|income|cash/i.test(candidate))companyName=candidate;
      }
    }

    const orderedPeriods=[...periods].sort((a,b)=>b-a);
    const latestYear=selectedYear&&orderedPeriods.includes(selectedYear)?selectedYear:orderedPeriods[0];
    const priorYear=orderedPeriods.find(year=>latestYear&&year<latestYear);

    for(let rowIndex=0;rowIndex<rows.length;rowIndex++){
      const row=rows[rowIndex];
      if(!row?.length)continue;

      let headerMap:Record<number,number>={};
      for(let candidateRow=Math.max(0,rowIndex-12);candidateRow<=Math.min(rows.length-1,rowIndex+2);candidateRow++){
        const candidate=rows[candidateRow];
        for(let col=0;col<candidate.length;col++){
          const match=String(candidate[col]??'').match(/\b((?:19|20|21|22)\d{2})\b/);
          if(match){const rawYear=Number(match[1]);const year=normalizeReportYear(rawYear);if(year>=1980&&year<=2027)headerMap[year]=col}
        }
      }

      const label=row.slice(0,Math.min(row.length,5)).map(value=>String(value??'').trim()).filter(Boolean).join(' ');
      const normalizedLabel=normalize(label);
      if(!normalizedLabel)continue;

      const currentCol=latestYear?headerMap[latestYear]:undefined;
      const priorCol=priorYear?headerMap[priorYear]:undefined;

      for(const [field,names] of Object.entries(aliases)){
        if(fields[field]!==undefined)continue;
        const matched=names.find(name=>{
          if(normalizedLabel.includes('per share')||normalizedLabel.includes('per diluted share')||normalizedLabel.includes('margin'))return false;
          return normalizedLabel===normalize(name)||normalizedLabel.includes(normalize(name));
        });
        if(!matched)continue;

        let currentValue:unknown;
        if(currentCol!==undefined)currentValue=row[currentCol];
        if(currentValue===undefined||currentValue===null||String(currentValue).trim()===''){
          const candidates=row.map(candidate=>numericValue(candidate)).filter((candidate):candidate is number=>candidate!==undefined&&!(Number.isInteger(candidate)&&candidate>=1900&&candidate<=2100));
          currentValue=candidates.at(-1);
        }
        const number=numericValue(currentValue);
        if(number!==undefined)fields[field]=number;

        if(priorCol!==undefined){
          const priorValue=numericValue(row[priorCol]);
          if(priorValue!==undefined){
            const priorFieldMap:Record<string,string>={grossSales:'priorRevenue',reportedOperatingProfit:'priorOperatingProfit',reportedNetProfit:'priorNetProfit',reportedTotalAssets:'priorAssets',reportedTotalLiabilities:'priorLiabilities',operatingCashFlow:'priorOperatingCashFlow'};
            const priorField=priorFieldMap[field];
            if(priorField&&!fields[priorField])fields[priorField]=priorValue;
          }
        }
      }

      if(priorCol!==undefined){
        const priorValue=numericValue(row[priorCol]);
        if(normalizedLabel.includes('inventories')&&!fields.openingInventory&&priorValue!==undefined)fields.openingInventory=priorValue;
        if((normalizedLabel.includes('accounts receivable')||normalizedLabel.includes('trade receivables'))&&!fields.openingReceivables&&priorValue!==undefined)fields.openingReceivables=priorValue;
        if((normalizedLabel.includes('accounts payable')||normalizedLabel.includes('trade payables'))&&!fields.openingPayables&&priorValue!==undefined)fields.openingPayables=priorValue;
      }
    }
  }

  if(fields.reportedTotalAssets!==undefined&&!fields.openingAssets&&fields.priorAssets!==undefined)fields.openingAssets=fields.priorAssets;

  const scaleFactor=scale.includes('billions')?1_000_000_000:scale.includes('millions')?1_000_000:scale.includes('thousands')?1_000:1;
  if(scaleFactor!==1){for(const key of Object.keys(fields)){const value=fields[key];if(typeof value==='number')fields[key]=value*scaleFactor}}

  const text=allText.join(' ').toLowerCase();
  let industry:string|undefined;
  if(/manufacturing|factory|production|industrial|machinery/.test(text))industry='Manufacturing';
  else if(/retail|merchandise|store|e commerce|ecommerce/.test(text))industry='Retail';
  else if(/wholesale|distributor|distribution/.test(text))industry='Wholesale';
  else if(/software|technology|saas|cloud|hardware|semiconductor|data center/.test(text))industry='Technology';
  else if(/consulting|professional services|accounting|legal|advisory/.test(text))industry='Professional services';
  else if(/construction|contractor|building|civil engineering/.test(text))industry='Construction';
  else if(/transport|logistics|shipping|freight|airline|rail/.test(text))industry='Transportation and logistics';
  else if(/hospitality|hotel|restaurant|tourism|travel/.test(text))industry='Hospitality';

  if(!companyName)companyName=cleanExtractedCompanyName(metadataName??'');

  const sortedPeriods=[...periods].sort((a,b)=>b-a);
  const reportingYear=selectedYear&&sortedPeriods.includes(normalizeReportYear(selectedYear))?normalizeReportYear(selectedYear):sortedPeriods[0];
  return {fields,companyName,year:reportingYear,industry,sheets:workbook.SheetNames,periods:sortedPeriods,scale};
}

export async function POST(request:NextRequest){
  try{
    const form=await request.formData();
    const file=form.get('file');
    if(!(file instanceof File))return NextResponse.json({error:'No file uploaded'},{status:400});
    const name=file.name.toLowerCase();
    const buffer=Buffer.from(await file.arrayBuffer());
    let text='';

    if(name.endsWith('.pdf')){
      try{
        const pdfParseModule=await import('pdf-parse');
        const PDFParse=(pdfParseModule as unknown as {PDFParse?:new (options:{data:Uint8Array})=>{getText:()=>Promise<{text:string}>;destroy:()=>Promise<void>}}).PDFParse;
        if(PDFParse){const parser=new PDFParse({data:new Uint8Array(buffer)});const parsed=await parser.getText();text=parsed.text;await parser.destroy()}else text='';
        if(text.trim().length<50)text=await recognizePdf(buffer);
      }catch{
        try{
          text=await recognizePdf(buffer);
        }catch{
          return NextResponse.json({error:'PDF text could not be extracted. Upload a CSV or Excel copy of the statements.'},{status:422})
        }
      }
    }else if(name.endsWith('.xlsx')||name.endsWith('.xls')||name.endsWith('.csv')||name.endsWith('.tsv')){
      const selectedYearText=form.get('year');
      const selectedYear=typeof selectedYearText==='string'&&selectedYearText.trim()!==''?Number(selectedYearText):undefined;

      if(name.endsWith('.csv')||name.endsWith('.tsv'))text=buffer.toString('utf8');
      else{
        const workbook=XLSX.read(buffer,{type:'buffer',cellDates:true});
        const workbookData=extractWorkbookFields(workbook,selectedYear);
        text=workbook.SheetNames.map(sheet=>XLSX.utils.sheet_to_csv(workbook.Sheets[sheet])).join('\n');
        const fields={...extractTextRows(text),...workbookData.fields};
        const detected=detectStatementTypes(fields);
        const filenameYearMatch=file.name.match(/\b((?:19|20|21|22)\d{2})\b/);
        const filenameYear=filenameYearMatch?Number(filenameYearMatch[1]):undefined;
        const validFilenameYear=filenameYear?normalizeReportYear(filenameYear):undefined;
        const usableFilenameYear=validFilenameYear&&validFilenameYear>=1980&&validFilenameYear<=2027?validFilenameYear:undefined;
        const filenameCompany=cleanExtractedCompanyName(file.name);
        return NextResponse.json({fields,text:text.slice(0,12000),filename:file.name,companyName:workbookData.companyName||filenameCompany||undefined,year:workbookData.year??usableFilenameYear,industry:workbookData.industry,sheets:workbookData.sheets,periods:workbookData.periods,scale:workbookData.scale,matched:Object.keys(fields).length,statementTypes:detected,source:'excel'});
      }
    }else if(name.endsWith('.json')){
      const original=JSON.parse(buffer.toString('utf8'));
      const fields=extractJson(original);
      const serialized=JSON.stringify(original);
      const years=[...serialized.matchAll(/\b((?:19|20|21|22)\d{2})\b/g)].map(match=>normalizeReportYear(Number(match[1]))).filter(year=>year>=1980&&year<=2027);
      const year=years.length?Math.max(...years):undefined;
      return NextResponse.json({fields,text:'JSON financial statement',filename:file.name,companyName:extractCompanyName('',file.name,original),year,industry:undefined,matched:Object.keys(fields).length,statementTypes:detectStatementTypes(fields),source:'json'});
    }else if(name.endsWith('.txt'))text=buffer.toString('utf8');
    else if(name.endsWith('.png')||name.endsWith('.jpg')||name.endsWith('.jpeg')||name.endsWith('.webp')||name.endsWith('.bmp')){
      text=await recognizeImage(buffer,file.type||'application/octet-stream');
    }else return NextResponse.json({error:'Unsupported file type. Use PDF, image, CSV, Excel, TXT, or JSON.'},{status:415});

    const fields=extractTextRows(text);
    const detected=detectStatementTypes(fields);
    const textYears=[...text.matchAll(/\b((?:19|20|21|22)\d{2})\b/g)].map(match=>normalizeReportYear(Number(match[1]))).filter(year=>year>=1980&&year<=2027);
    const detectedYear=textYears.length?Math.max(...textYears):undefined;
    const lowerText=text.toLowerCase();
    const detectedIndustry=(
      lowerText.includes('manufacturing')||lowerText.includes('factory')||lowerText.includes('industrial')?'Manufacturing':
      lowerText.includes('retail')||lowerText.includes('merchandise')?'Retail':
      lowerText.includes('wholesale')||lowerText.includes('distributor')?'Wholesale':
      lowerText.includes('technology')||lowerText.includes('software')||lowerText.includes('saas')?'Technology':
      lowerText.includes('consulting')||lowerText.includes('professional services')?'Professional services':
      lowerText.includes('construction')||lowerText.includes('contractor')?'Construction':
      lowerText.includes('transport')||lowerText.includes('logistics')||lowerText.includes('shipping')?'Transportation and logistics':
      lowerText.includes('hospitality')||lowerText.includes('hotel')||lowerText.includes('restaurant')?'Hospitality':undefined
    );
    return NextResponse.json({fields,text:text.slice(0,12000),filename:file.name,companyName:extractCompanyName(text,file.name),year:detectedYear,industry:detectedIndustry,matched:Object.keys(fields).length,statementTypes:detected,source:'text'});
  }catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Could not parse the uploaded statement'},{status:500})}
}
