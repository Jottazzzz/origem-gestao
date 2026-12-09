import test from "node:test";
import assert from "node:assert/strict";
import { resolveCollectionAddress, headquartersAddress, formatCollectionAddress, formatCollectionCep, emptyCollectionAddress, collectionAddressSchema } from "../lib/collection-address.ts";

const seat={cep:"78000-123",street:"Rua A",streetNumber:"10",complement:"Fundos, portão azul",neighborhood:"Centro",city:"Cuiabá",state:"MT"};
test("endereço da sede mantém campos estruturados e complemento com vírgula",()=>{
 const result=resolveCollectionAddress(seat,headquartersAddress(seat));
 assert.deepEqual(result.fields,seat);
 assert.equal(result.legacyAddress,"");
 assert.equal(result.inheritedCep,false);
});
test("endereço específico da coleta tem precedência",()=>{
 const fields={...seat,cep:"78100-456",street:"Rua B",city:"Várzea Grande"};
 assert.deepEqual(resolveCollectionAddress(seat,"Outro endereço",fields).fields,fields);
});
test("CEP ausente na coleta herda sede sem trocar os outros campos",()=>{
 const fields={...seat,cep:"",street:"Rua B",city:"Várzea Grande"};
 const result=resolveCollectionAddress(seat,"Outro endereço",fields);
 assert.deepEqual(result.fields,{...fields,cep:seat.cep});
 assert.equal(result.inheritedCep,true);
});
test("endereço antigo reconhece cidade/UF antes da referência e preserva o texto",()=>{
 const raw="Rua B, 45, Centro, Várzea Grande/MT, referência: portão";
 const result=resolveCollectionAddress(seat,raw);
 assert.equal(result.legacyAddress,raw);
 assert.deepEqual(result.fields,{cep:seat.cep,street:"Rua B",streetNumber:"45",complement:"referência: portão",neighborhood:"Centro",city:"Várzea Grande",state:"MT"});
 assert.equal(result.inheritedCep,true);
});
test("endereço antigo usa CEP próprio quando informado",()=>{
 const raw="Rua B, 45, Centro, Várzea Grande/MT, CEP 78100-456, referência: portão";
 const result=resolveCollectionAddress(seat,raw);
 assert.equal(result.fields.cep,"78100-456");
 assert.equal(result.fields.city,"Várzea Grande");
 assert.equal(result.fields.neighborhood,"Centro");
 assert.equal(result.fields.complement,"referência: portão");
 assert.equal(result.inheritedCep,false);
});
test("texto ambíguo fica disponível para revisão sem preencher endereço incorreto",()=>{
 const raw="Rua B, perto do mercado, referência sem número";
 const result=resolveCollectionAddress(seat,raw);
 assert.equal(result.legacyAddress,raw);
 assert.deepEqual(result.fields,{...emptyCollectionAddress(),cep:seat.cep});
});
test("máscara de CEP e validação aceitam os dois formatos",()=>{
 assert.equal(formatCollectionCep("78000123"),"78000-123");
 assert.equal(formatCollectionCep("78000-123"),"78000-123");
 assert.equal(collectionAddressSchema.safeParse({...seat,cep:"78000123"}).success,true);
 assert.equal(collectionAddressSchema.safeParse({...seat,cep:"78000"}).success,false);
 assert.match(formatCollectionAddress(seat),/Fundos, portão azul/);
});
