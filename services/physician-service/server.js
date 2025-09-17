import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROTO_PATH = path.resolve(__dirname, '../../shared/protos/physician.proto');

// load proto
const def = protoLoader.loadSync(PROTO_PATH);
const pkg = grpc.loadPackageDefinition(def);

// ✅ Lấy đúng namespace theo package `physician.v1`
const proto = pkg.physician.v1;

const db = {
  physicians: new Map([
    ['d_1', { id: 'd_1', email: 'doc1@clinic.com', title: 'MD', firstName: 'Lan', lastName: 'Nguyen' }],
    ['d_2', { id: 'd_2', email: 'doc2@clinic.com', title: 'MD', firstName: 'Minh', lastName: 'Tran' }],
  ]),
};

function GetPhysician(call, callback) {
  const p = db.physicians.get(call.request.id);
  if (!p) return callback({ code: grpc.status.NOT_FOUND, message: 'Not found' });
  callback(null, p);
}

function ListPhysicians(call, callback) {
  const page = call.request.page || 1;
  const limit = call.request.limit || 10;
  const arr = Array.from(db.physicians.values());
  const total = arr.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const start = (page - 1) * limit;
  const data = arr.slice(start, start + limit);
  callback(null, { data, page, total, totalPages });
}

function main() {
  const server = new grpc.Server();
  // ✅ addService phải dùng .service từ đúng class
  server.addService(proto.PhysicianService.service, { GetPhysician, ListPhysicians });

  const addr = `0.0.0.0:${process.env.PORT || 50052}`;
  server.bindAsync(addr, grpc.ServerCredentials.createInsecure(), () => {
    server.start();
    console.log('PhysicianService gRPC on', addr);
  });
}

main();
