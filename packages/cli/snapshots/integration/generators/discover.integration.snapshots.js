// IMPORTANT
// This snapshot file is auto-generated, but designed for humans.
// It should be checked into source control and tracked carefully.
// Re-generate by setting UPDATE_SNAPSHOTS=1 and running tests.
// Make sure to inspect the changes in the snapshots below.
// Do not ignore changes!

'use strict';

exports[`lb4 discover integration generates all models without prompts using --all --datasource 1`] = `
import {Entity, model, property} from '@loopback/repository';

@model()
export class Schema extends Entity {
  // Define well-known properties here

  // Indexer property to allow additional data
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [prop: string]: any;

  constructor(data?: Partial<Schema>) {
    super(data);
  }
}

export interface SchemaRelations {
  // describe navigational properties here
}

export type SchemaWithRelations = Schema & SchemaRelations;

`;


exports[`lb4 discover integration generates all models without prompts using --all --datasource 2`] = `
import {Entity, model, property} from '@loopback/repository';

@model()
export class View extends Entity {
  // Define well-known properties here

  // Indexer property to allow additional data
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [prop: string]: any;

  constructor(data?: Partial<View>) {
    super(data);
  }
}

export interface ViewRelations {
  // describe navigational properties here
}

export type ViewWithRelations = View & ViewRelations;

`;


exports[`lb4 discover integration model discovery does not mark id property as required based on optionalId option 1`] = `
import {Entity, model, property} from '@loopback/repository';

@model()
export class Test extends Entity {
  @property({
    type: 'date',
  })
  dateTest?: string;

  @property({
    type: 'number',
  })
  numberTest?: number;

  @property({
    type: 'string',
  })
  stringTest?: string;

  @property({
    type: 'boolean',
  })
  booleanText?: boolean;

  @property({
    type: 'number',
    scale: 0,
    id: 1,
  })
  id?: number;

  @property({
    type: 'boolean',
  })
  isActive?: boolean;

  // Define well-known properties here

  // Indexer property to allow additional data
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [prop: string]: any;

  constructor(data?: Partial<Test>) {
    super(data);
  }
}

export interface TestRelations {
  // describe navigational properties here
}

export type TestWithRelations = Test & TestRelations;

`;


exports[`lb4 discover integration model discovery generate relations across self-ref, multiple pair relations, hasOne, and hasMany 1`] = `
import {Entity, model, property, belongsTo} from '@loopback/repository';
import {Doctor, Patient} from '.';

@model()
export class Appointment extends Entity {
  @property({
    type: 'number',
    precision: 10,
    scale: 0,
    generated: 1,
    id: 1,
    mysql: {columnName: 'id', dataType: 'int', dataLength: null, dataPrecision: 10, dataScale: 0, nullable: 'N', generated: 1},
  })
  id?: number;

  
  @belongsTo(() => Patient, {name: 'patient'}, {
      type: 'number',
      precision: 10,
      scale: 0,
      generated: 0,
      mysql: {columnName: 'patientId', dataType: 'int', dataLength: null, dataPrecision: 10, dataScale: 0, nullable: 'Y', generated: 0},
    })
  patientId?: number;

  
  @belongsTo(() => Doctor, {name: 'doctor'}, {
      type: 'number',
      precision: 10,
      scale: 0,
      generated: 0,
      mysql: {columnName: 'doctorId', dataType: 'int', dataLength: null, dataPrecision: 10, dataScale: 0, nullable: 'Y', generated: 0},
    })
  doctorId?: number;

  
  @belongsTo(() => Doctor, {name: 'reviewerDoctor'}, {
      type: 'number',
      precision: 10,
      scale: 0,
      generated: 0,
      mysql: {columnName: 'reviewerDoctorId', dataType: 'int', dataLength: null, dataPrecision: 10, dataScale: 0, nullable: 'Y', generated: 0},
    })
  reviewerDoctorId?: number;

  // Define well-known properties here

  // Indexer property to allow additional data
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [prop: string]: any;

  constructor(data?: Partial<Appointment>) {
    super(data);
  }
}

export interface AppointmentRelations {
  // describe navigational properties here
}

export type AppointmentWithRelations = Appointment & AppointmentRelations;

`;


exports[`lb4 discover integration model discovery generate relations across self-ref, multiple pair relations, hasOne, and hasMany 2`] = `
import {Entity, model, property, belongsTo, hasMany} from '@loopback/repository';
import {Appointment} from '.';

@model()
export class Doctor extends Entity {
  @property({
    type: 'number',
    scale: 0,
    id: 1,
  })
  id?: number;

  @property({
    type: 'string',
    length: 45,
  })
  name?: string;

  
  @belongsTo(() => Doctor, {name: 'reportsTo'}, {
      type: 'number',
      precision: 10,
      scale: 0,
      generated: 0,
      mysql: {columnName: 'reportsTo', dataType: 'int', dataLength: null, dataPrecision: 10, dataScale: 0, nullable: 'Y', generated: 0},
    })
  reportsTo?: number;

  // Define well-known properties here

  // Indexer property to allow additional data
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [prop: string]: any;

  constructor(data?: Partial<Doctor>) {
    super(data);
  }


  @hasMany(() => Doctor, {name: 'doctorsByReportsTo', keyTo: 'reportsTo'})
  doctorsByReportsTo: Doctor[];

  @hasMany(() => Appointment, {name: 'appointmentsByDoctor', keyTo: 'doctorId'})
  appointmentsByDoctor: Appointment[];

  @hasMany(() => Appointment, {name: 'appointmentsByReviewerDoctor', keyTo: 'reviewerDoctorId'})
  appointmentsByReviewerDoctor: Appointment[];
}

export interface DoctorRelations {
  // describe navigational properties here
}

export type DoctorWithRelations = Doctor & DoctorRelations;

`;


exports[`lb4 discover integration model discovery generate relations across self-ref, multiple pair relations, hasOne, and hasMany 3`] = `
import {Entity, model, property, hasOne, hasMany} from '@loopback/repository';
import {MedicalRecord, Appointment} from '.';

@model()
export class Patient extends Entity {
  @property({
    type: 'number',
    scale: 0,
    id: 1,
  })
  pid?: number;

  @property({
    type: 'string',
    length: 45,
  })
  name?: string;

  // Define well-known properties here

  // Indexer property to allow additional data
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [prop: string]: any;

  constructor(data?: Partial<Patient>) {
    super(data);
  }


  @hasOne(() => MedicalRecord, {name: 'medicalRecord', keyTo: 'patientId'})
  medicalRecord: MedicalRecord;

  @hasMany(() => Appointment, {name: 'appointments', keyTo: 'patientId'})
  appointments: Appointment[];
}

export interface PatientRelations {
  // describe navigational properties here
}

export type PatientWithRelations = Patient & PatientRelations;

`;


exports[`lb4 discover integration model discovery generate relations across self-ref, multiple pair relations, hasOne, and hasMany 4`] = `
import {inject, Getter} from '@loopback/core';
import {DefaultCrudRepository, repository, BelongsToAccessor} from '@loopback/repository';
import {MemDataSource} from '../datasources';
import {Appointment, AppointmentRelations, Doctor, Patient} from '../models';
import {DoctorRepository} from './doctor.repository';
import {PatientRepository} from './patient.repository';

export class AppointmentRepository extends DefaultCrudRepository<Appointment, typeof Appointment.prototype.id, AppointmentRelations> {
  constructor(@inject('datasources.mem') dataSource: MemDataSource, @repository.getter('DoctorRepository') doctorRepositoryGetter: Getter<DoctorRepository>, @repository.getter('PatientRepository') patientRepositoryGetter: Getter<PatientRepository>) {
    super(Appointment, dataSource);
    this.doctor = this.createBelongsToAccessorFor('doctor', doctorRepositoryGetter);
    this.registerInclusionResolver('doctor', this.doctor.inclusionResolver);
    this.reviewerDoctor = this.createBelongsToAccessorFor('reviewerDoctor', doctorRepositoryGetter);
    this.registerInclusionResolver('reviewerDoctor', this.reviewerDoctor.inclusionResolver);
    this.patient = this.createBelongsToAccessorFor('patient', patientRepositoryGetter);
    this.registerInclusionResolver('patient', this.patient.inclusionResolver);
  }


  public readonly doctor: BelongsToAccessor<Doctor, typeof Appointment.prototype.id>;

  public readonly reviewerDoctor: BelongsToAccessor<Doctor, typeof Appointment.prototype.id>;

  public readonly patient: BelongsToAccessor<Patient, typeof Appointment.prototype.id>;
}

`;


exports[`lb4 discover integration model discovery generate relations across self-ref, multiple pair relations, hasOne, and hasMany 5`] = `
import {inject, Getter} from '@loopback/core';
import {DefaultCrudRepository, repository, BelongsToAccessor, HasManyRepositoryFactory} from '@loopback/repository';
import {MemDataSource} from '../datasources';
import {Doctor, DoctorRelations, Appointment} from '../models';
import {AppointmentRepository} from './appointment.repository';

export class DoctorRepository extends DefaultCrudRepository<Doctor, typeof Doctor.prototype.id, DoctorRelations> {
  constructor(@inject('datasources.mem') dataSource: MemDataSource, @repository.getter('DoctorRepository') doctorRepositoryGetter: Getter<DoctorRepository>, @repository.getter('AppointmentRepository') appointmentRepositoryGetter: Getter<AppointmentRepository>) {
    super(Doctor, dataSource);
    this.reportsTo = this.createBelongsToAccessorFor('reportsTo', doctorRepositoryGetter);
    this.registerInclusionResolver('reportsTo', this.reportsTo.inclusionResolver);
    this.doctorsByReportsTo = this.createHasManyRepositoryFactoryFor('doctorsByReportsTo', doctorRepositoryGetter);
    this.registerInclusionResolver('doctorsByReportsTo', this.doctorsByReportsTo.inclusionResolver);
    this.appointmentsByDoctor = this.createHasManyRepositoryFactoryFor('appointmentsByDoctor', appointmentRepositoryGetter);
    this.registerInclusionResolver('appointmentsByDoctor', this.appointmentsByDoctor.inclusionResolver);
    this.appointmentsByReviewerDoctor = this.createHasManyRepositoryFactoryFor('appointmentsByReviewerDoctor', appointmentRepositoryGetter);
    this.registerInclusionResolver('appointmentsByReviewerDoctor', this.appointmentsByReviewerDoctor.inclusionResolver);
  }


  public readonly reportsTo: BelongsToAccessor<Doctor, typeof Doctor.prototype.id>;

  public readonly doctorsByReportsTo: HasManyRepositoryFactory<Doctor, typeof Doctor.prototype.id>;

  public readonly appointmentsByDoctor: HasManyRepositoryFactory<Appointment, typeof Doctor.prototype.id>;

  public readonly appointmentsByReviewerDoctor: HasManyRepositoryFactory<Appointment, typeof Doctor.prototype.id>;
}

`;


exports[`lb4 discover integration model discovery generate relations across self-ref, multiple pair relations, hasOne, and hasMany 6`] = `
import {inject, Getter} from '@loopback/core';
import {DefaultCrudRepository, repository, HasOneRepositoryFactory, HasManyRepositoryFactory} from '@loopback/repository';
import {MemDataSource} from '../datasources';
import {Patient, PatientRelations, MedicalRecord, Appointment} from '../models';
import {MedicalRecordRepository} from './medical-record.repository';
import {AppointmentRepository} from './appointment.repository';

export class PatientRepository extends DefaultCrudRepository<Patient, typeof Patient.prototype.pid, PatientRelations> {
  constructor(@inject('datasources.mem') dataSource: MemDataSource, @repository.getter('MedicalRecordRepository') medicalRecordRepositoryGetter: Getter<MedicalRecordRepository>, @repository.getter('AppointmentRepository') appointmentRepositoryGetter: Getter<AppointmentRepository>) {
    super(Patient, dataSource);
    this.medicalRecord = this.createHasOneRepositoryFactoryFor('medicalRecord', medicalRecordRepositoryGetter);
    this.registerInclusionResolver('medicalRecord', this.medicalRecord.inclusionResolver);
    this.appointments = this.createHasManyRepositoryFactoryFor('appointments', appointmentRepositoryGetter);
    this.registerInclusionResolver('appointments', this.appointments.inclusionResolver);
  }


  public readonly medicalRecord: HasOneRepositoryFactory<MedicalRecord, typeof Patient.prototype.pid>;

  public readonly appointments: HasManyRepositoryFactory<Appointment, typeof Patient.prototype.pid>;
}

`;


exports[`lb4 discover integration model discovery generate relations across self-ref, multiple pair relations, hasOne, and hasMany 7`] = `
import {repository, Filter} from '@loopback/repository';
import {get, param, getModelSchemaRef} from '@loopback/rest';
import {Appointment, Doctor} from '../models';
import {AppointmentRepository, DoctorRepository} from '../repositories';

export class AppointmentDoctorIdDoctorController {
  constructor(@repository(AppointmentRepository) public appointmentRepository: AppointmentRepository) {
  }

  @get('/appointments/{id}/doctor-id-doctor', {
    responses: {
      '200': {
        description: 'Doctor belonging to Appointment',
        content: {
          'application/json': {
            schema: getModelSchemaRef(Doctor),
          },
        },
      },
    },
  })
  async getDoctorDoctor(@param.path.number('id') id: typeof Appointment.prototype.id): Promise<Doctor> {
    return this.appointmentRepository.doctor(id);
  }
}

`;


exports[`lb4 discover integration model discovery generate relations across self-ref, multiple pair relations, hasOne, and hasMany 8`] = `
import {repository, Filter} from '@loopback/repository';
import {get, param, getModelSchemaRef} from '@loopback/rest';
import {Appointment, Doctor} from '../models';
import {AppointmentRepository, DoctorRepository} from '../repositories';

export class AppointmentReviewerDoctorIdDoctorController {
  constructor(@repository(AppointmentRepository) public appointmentRepository: AppointmentRepository) {
  }

  @get('/appointments/{id}/reviewer-doctor-id-doctor', {
    responses: {
      '200': {
        description: 'Doctor belonging to Appointment',
        content: {
          'application/json': {
            schema: getModelSchemaRef(Doctor),
          },
        },
      },
    },
  })
  async getDoctorReviewerDoctor(@param.path.number('id') id: typeof Appointment.prototype.id): Promise<Doctor> {
    return this.appointmentRepository.reviewerDoctor(id);
  }
}

`;


exports[`lb4 discover integration model discovery generate relations across self-ref, multiple pair relations, hasOne, and hasMany 9`] = `
import {repository, Filter} from '@loopback/repository';
import {get, param, getModelSchemaRef} from '@loopback/rest';
import {Doctor} from '../models';
import {DoctorRepository} from '../repositories';

export class DoctorBelongsToDoctorController {
  constructor(@repository(DoctorRepository) public doctorRepository: DoctorRepository) {
  }

  @get('/doctors/{id}/doctor-belongs-to', {
    responses: {
      '200': {
        description: 'Doctor belonging to Doctor',
        content: {
          'application/json': {
            schema: getModelSchemaRef(Doctor),
          },
        },
      },
    },
  })
  async getDoctor(@param.path.number('id') id: typeof Doctor.prototype.id): Promise<Doctor> {
    return this.doctorRepository.reportsTo(id);
  }
}

`;


exports[`lb4 discover integration model discovery generate relations across self-ref, multiple pair relations, hasOne, and hasMany 10`] = `
import {repository, Filter, CountSchema, Where, Count} from '@loopback/repository';
import {get, param, getModelSchemaRef, post, patch, del, requestBody, getWhereSchemaFor} from '@loopback/rest';
import {Doctor} from '../models';
import {DoctorRepository} from '../repositories';

export class DoctorHasManyDoctorController {
  constructor(@repository(DoctorRepository) public doctorRepository: DoctorRepository) {
  }

  @get('/doctors/{id}/doctors-has-many', {
    responses: {
      '200': {
        description: 'Array of Doctor instances belonging to Doctor',
        content: {
          'application/json': {
            schema: {type: 'array', items: getModelSchemaRef(Doctor, {includeRelations: true})},
          },
        },
      },
    },
  })
  async findDoctor(@param.path.number('id') id: typeof Doctor.prototype.id, @param.filter(Doctor) filter: Filter<Doctor>): Promise<Doctor[]> {
    return this.doctorRepository.doctorsByReportsTo(id).find(filter);
  }

  @post('/doctors/{id}/doctors-has-many', {
    responses: {
      '200': {
        description: 'Doctor instance created on Doctor',
        content: {
          'application/json': {
            schema: getModelSchemaRef(Doctor),
          },
        },
      },
    },
  })
  async createDoctor(@param.path.number('id') id: typeof Doctor.prototype.id, @requestBody({
    content: {
      'application/json': {
        schema: getModelSchemaRef(Doctor, {title: 'NewDoctorInDoctor', exclude: ['id']}),
      },
    },
  }) doctorData: Omit<Doctor, 'id'>): Promise<Doctor> {
    return this.doctorRepository.doctorsByReportsTo(id).create(doctorData);
  }

  @patch('/doctors/{id}/doctors-has-many', {
    responses: {
      '200': {
        description: 'Doctor.Doctor PATCH success count',
        content: {'application/json': {schema: CountSchema}},
      },
    },
  })
  async patchDoctor(@param.path.number('id') id: typeof Doctor.prototype.id, @requestBody({
    content: {
      'application/json': {
        schema: getModelSchemaRef(Doctor, {partial: true}),
      },
    },
  }) doctorData: Partial<Doctor>, @param.query.object('where', getWhereSchemaFor(Doctor)) where: Where<Doctor>): Promise<Count> {
    return this.doctorRepository.doctorsByReportsTo(id).patch(doctorData, where);
  }

  @del('/doctors/{id}/doctors-has-many', {
    responses: {
      '200': {
        description: 'Doctor.Doctor DELETE success count',
        content: {'application/json': {schema: CountSchema}},
      },
    },
  })
  async deleteDoctor(@param.path.number('id') id: typeof Doctor.prototype.id, @param.query.object('where', getWhereSchemaFor(Doctor)) where: Where<Doctor>): Promise<Count> {
    return this.doctorRepository.doctorsByReportsTo(id).delete(where);
  }
}

`;


exports[`lb4 discover integration model discovery generate relations across self-ref, multiple pair relations, hasOne, and hasMany 11`] = `
import {repository, Filter, CountSchema, Where, Count} from '@loopback/repository';
import {get, param, getModelSchemaRef, post, patch, del, requestBody, getWhereSchemaFor} from '@loopback/rest';
import {Patient, MedicalRecord} from '../models';
import {PatientRepository, MedicalRecordRepository} from '../repositories';

export class PatientMedicalRecordController {
  constructor(@repository(PatientRepository) public patientRepository: PatientRepository) {
  }

  @get('/patients/{id}/medical-record', {
    responses: {
      '200': {
        description: 'MedicalRecord model instance belonging to Patient',
        content: {
          'application/json': {
            schema: getModelSchemaRef(MedicalRecord),
          },
        },
      },
    },
  })
  async getMedicalRecord(@param.path.number('id') id: typeof Patient.prototype.pid): Promise<MedicalRecord> {
    return this.patientRepository.medicalRecord(id).get();
  }

  @post('/patients/{id}/medical-record', {
    responses: {
      '200': {
        description: 'MedicalRecord model instance created on Patient',
        content: {
          'application/json': {
            schema: getModelSchemaRef(MedicalRecord),
          },
        },
      },
    },
  })
  async createMedicalRecord(@param.path.number('id') id: typeof Patient.prototype.pid, @requestBody({
    content: {
      'application/json': {
        schema: getModelSchemaRef(MedicalRecord, {title: 'NewMedicalRecordInPatient', exclude: ['id']}),
      },
    },
  }) medicalRecordData: Omit<MedicalRecord, 'id'>): Promise<MedicalRecord> {
    return this.patientRepository.medicalRecord(id).create(medicalRecordData);
  }

  @patch('/patients/{id}/medical-record', {
    responses: {
      '200': {
        description: 'Patient.MedicalRecord PATCH success count',
        content: {'application/json': {schema: CountSchema}},
      },
    },
  })
  async patchMedicalRecord(@param.path.number('id') id: typeof Patient.prototype.pid, @requestBody({
    content: {
      'application/json': {
        schema: getModelSchemaRef(MedicalRecord, {partial: true}),
      },
    },
  }) medicalRecordData: Partial<MedicalRecord>, @param.query.object('where', getWhereSchemaFor(MedicalRecord)) where: Where<MedicalRecord>): Promise<Count> {
    return this.patientRepository.medicalRecord(id).patch(medicalRecordData, where);
  }

  @del('/patients/{id}/medical-record', {
    responses: {
      '200': {
        description: 'Patient.MedicalRecord DELETE success count',
        content: {'application/json': {schema: CountSchema}},
      },
    },
  })
  async deleteMedicalRecord(@param.path.number('id') id: typeof Patient.prototype.pid, @param.query.object('where', getWhereSchemaFor(MedicalRecord)) where: Where<MedicalRecord>): Promise<Count> {
    return this.patientRepository.medicalRecord(id).delete(where);
  }
}

`;


exports[`lb4 discover integration model discovery generates all models without prompts using --all --dataSource 1`] = `
import {Entity, model, property} from '@loopback/repository';

@model()
export class Schema extends Entity {
  // Define well-known properties here

  // Indexer property to allow additional data
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [prop: string]: any;

  constructor(data?: Partial<Schema>) {
    super(data);
  }
}

export interface SchemaRelations {
  // describe navigational properties here
}

export type SchemaWithRelations = Schema & SchemaRelations;

`;


exports[`lb4 discover integration model discovery generates all models without prompts using --all --dataSource 2`] = `
import {Entity, model, property} from '@loopback/repository';

@model()
export class View extends Entity {
  // Define well-known properties here

  // Indexer property to allow additional data
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [prop: string]: any;

  constructor(data?: Partial<View>) {
    super(data);
  }
}

export interface ViewRelations {
  // describe navigational properties here
}

export type ViewWithRelations = View & ViewRelations;

`;


exports[`lb4 discover integration model discovery keeps model property names the same as the db column names 1`] = `
import {Entity, model, property} from '@loopback/repository';

@model()
export class Naming extends Entity {
  @property({
    type: 'number',
    id: 1,
    required: true,
  })
  ID: number;

  @property({
    type: 'number',
  })
  snake_case?: number;

  @property({
    type: 'boolean',
  })
  lowercase?: boolean;

  @property({
    type: 'number',
  })
  camelCase?: number;

  // Define well-known properties here

  // Indexer property to allow additional data
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [prop: string]: any;

  constructor(data?: Partial<Naming>) {
    super(data);
  }
}

export interface NamingRelations {
  // describe navigational properties here
}

export type NamingWithRelations = Naming & NamingRelations;

`;


exports[`lb4 discover integration model discovery treatTINYINT1AsTinyInt set to false to treat tinyint(1) as boolean 1`] = `
import {Entity, model, property} from '@loopback/repository';

@model()
export class Test extends Entity {
  @property({
    type: 'date',
  })
  dateTest?: string;

  @property({
    type: 'number',
  })
  numberTest?: number;

  @property({
    type: 'string',
  })
  stringTest?: string;

  @property({
    type: 'boolean',
  })
  booleanText?: boolean;

  @property({
    type: 'number',
    scale: 0,
    id: 1,
  })
  id?: number;

  @property({
    type: 'boolean',
  })
  isActive?: boolean;

  // Define well-known properties here

  // Indexer property to allow additional data
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [prop: string]: any;

  constructor(data?: Partial<Test>) {
    super(data);
  }
}

export interface TestRelations {
  // describe navigational properties here
}

export type TestWithRelations = Test & TestRelations;

`;


exports[`lb4 discover integration model discovery uses a different --outDir if provided 1`] = `
import {Entity, model, property} from '@loopback/repository';

@model()
export class Test extends Entity {
  @property({
    type: 'date',
  })
  dateTest?: string;

  @property({
    type: 'number',
  })
  numberTest?: number;

  @property({
    type: 'string',
  })
  stringTest?: string;

  @property({
    type: 'boolean',
  })
  booleanText?: boolean;

  @property({
    type: 'number',
    scale: 0,
    id: 1,
  })
  id?: number;

  @property({
    type: 'boolean',
  })
  isActive?: boolean;

  // Define well-known properties here

  // Indexer property to allow additional data
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [prop: string]: any;

  constructor(data?: Partial<Test>) {
    super(data);
  }
}

export interface TestRelations {
  // describe navigational properties here
}

export type TestWithRelations = Test & TestRelations;

`;
