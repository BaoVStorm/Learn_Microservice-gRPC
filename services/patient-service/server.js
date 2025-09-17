import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PATIENT_PROTO = path.resolve(__dirname, '../../shared/protos/patient.proto');
const PHYSICIAN_PROTO = path.resolve(__dirname, '../../shared/protos/physician.proto');

// Load patient proto
const patientDef = protoLoader.loadSync(PATIENT_PROTO);
const patientPkg = grpc.loadPackageDefinition(patientDef);
const patientProto = patientPkg.patient.v1; // ✅

const physicianDef = protoLoader.loadSync(PHYSICIAN_PROTO);
const physicianPkg = grpc.loadPackageDefinition(physicianDef);
const physicianProto = physicianPkg.physician.v1; // ✅

const PhysicianClient = new physicianProto.PhysicianService(
    process.env.PHYSICIAN_ADDR || 'localhost:50052',
    grpc.credentials.createInsecure(),
);

const db = { patients: new Map() };

function CreatePatient(call, callback) {
    const { email, firstName, lastName, physicianId } = call.request;

    // optional: validate physician exists
    PhysicianClient.GetPhysician({ id: physicianId }, (err) => {
        if (err) return callback({ code: grpc.status.INVALID_ARGUMENT, message: 'Invalid physicianId' });

        const id = 'p_' + Date.now();
        const record = { id, email, firstName, lastName, physicianId };
        db.patients.set(id, record);
        callback(null, { id });
    });
}

function GetPatient(call, callback) {
    const p = db.patients.get(call.request.id);
    if (!p) return callback({ code: grpc.status.NOT_FOUND, message: 'Not found' });
    callback(null, p);
}

function ListPatients(call, callback) {
    const page = call.request.page || 1;
    const limit = call.request.limit || 10;
    const arr = Array.from(db.patients.values());
    const total = arr.length;
    const totalPages = Math.ceil(total / limit) || 1;
    const start = (page - 1) * limit;
    const data = arr.slice(start, start + limit);
    callback(null, { data, page, total, totalPages });
}

function main() {
    const server = new grpc.Server();
    server.addService(patientProto.PatientService.service, {
        CreatePatient,
        GetPatient,
        ListPatients,
    });

    const addr = `0.0.0.0:${process.env.PORT || 50051}`;
    server.bindAsync(addr, grpc.ServerCredentials.createInsecure(), () => {
        server.start();
        console.log('PatientService gRPC on', addr);
    });
}

main();
