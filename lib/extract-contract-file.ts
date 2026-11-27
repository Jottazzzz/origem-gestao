export async function extractContractFile(file:File){
 if(file.size>10*1024*1024)throw Error('O arquivo deve ter no máximo 10 MB.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(/\.pdf$/i.test(file.name)){
 if(new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')throw Error('Arquivo PDF inválido.');
 const pdfjs=await import('pdfjs-dist');
 pdfjs.GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
 const task=pdfjs.getDocument({data:bytes,disableFontFace:true,useWorkerFetch:false});
 try{const pdf=await task.promise;if(pdf.numPages>80)throw Error('Use um contrato com até 80 páginas.');
 let text='';for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i),content=await page.getTextContent();text+=content.items.map(item=>'str'in item?item.str:'').join(' ')+'\n';if(text.length>2_000_000)throw Error('O documento contém texto demais.');page.cleanup()}
 if(text.trim().length<100)throw Error('PDF sem texto selecionável. Digitalizações precisam de OCR antes de anexar.');
 return text;
 }finally{await task.destroy()}
 }
 if(/\.docx$/i.test(file.name)){
 const {unzipSync,strFromU8}=await import('fflate');
 const files=unzipSync(bytes,{filter:f=>f.name==='word/document.xml'&&f.originalSize<=2_000_000});
 const xml=files['word/document.xml'];if(!xml)throw Error('DOCX inválido ou documento maior que o limite de leitura.');
 const parsed=new DOMParser().parseFromString(strFromU8(xml),'application/xml');
 if(parsed.querySelector('parsererror'))throw Error('Não foi possível ler o DOCX.');
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
 return [...parsed.getElementsByTagNameNS(ns,'p')].map(p=>[...p.getElementsByTagNameNS(ns,'t')].map(t=>t.textContent??'').join('')).join('\n');
 }
 throw Error('Selecione um arquivo .pdf ou .docx.');
}
