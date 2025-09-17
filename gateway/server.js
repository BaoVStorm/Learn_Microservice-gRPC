import express from 'express';
import cors from 'cors';
import http from 'http';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PATIENT_PROTO = path.resolve(__dirname, '../shared/protos/patient.proto');
const PHYSICIAN_PROTO = path.resolve(__dirname, '../shared/protos/physician.proto');

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.ALLOW_ORIGIN?.split(',') || '*' }));

// gRPC clients (✅ lấy đúng namespace)
const patientDef = protoLoader.loadSync(PATIENT_PROTO);
const patientPkg = grpc.loadPackageDefinition(patientDef);
const patientProto = patientPkg.patient.v1;
const PatientClient = new patientProto.PatientService(
    process.env.PATIENT_ADDR || 'localhost:50051',
    grpc.credentials.createInsecure(),
);

const physicianDef = protoLoader.loadSync(PHYSICIAN_PROTO);
const physicianPkg = grpc.loadPackageDefinition(physicianDef);
const physicianProto = physicianPkg.physician.v1;
const PhysicianClient = new physicianProto.PhysicianService(
    process.env.PHYSICIAN_ADDR || 'localhost:50052',
    grpc.credentials.createInsecure(),
);

// REST BFF
app.post('/patients', (req, res) => {
    PatientClient.CreatePatient(req.body, (err, resp) => {
        if (err) return res.status(400).json({ error: err.message });
        res.json(resp);
    });
});

app.get('/patients/:id', (req, res) => {
    PatientClient.GetPatient({ id: req.params.id }, (err, resp) => {
        if (err) return res.status(404).json({ error: err.message });
        res.json(resp);
    });
});

app.get('/physicians/:id', (req, res) => {
    PhysicianClient.GetPhysician({ id: req.params.id }, (err, resp) => {
        if (err) return res.status(404).json({ error: err.message });
        res.json(resp);
    });
});

const server = http.createServer(app);
const PORT = process.env.PORT || 8080;
server.listen(PORT, () => console.log('Gateway on http://localhost:' + PORT));
