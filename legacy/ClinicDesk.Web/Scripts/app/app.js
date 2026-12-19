// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
// Known problem #8: globals on window, no modules, no build step.
var ClinicDesk = window.ClinicDesk = {
    apiRoot: '/api/',
    doctors: ['Dr. Amara Reyes', 'Dr. Jonas Lindqvist', 'Dr. Mei Tanaka'],
    times: (function () {
        var list = [];
        for (var m = 8 * 60; m <= 17 * 60 + 30; m += 15) {
            list.push(('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2));
        }
        return list;
    })(),
    today: function () {
        var d = new Date();   // browser local time
        return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    },
    showAlert: function (type, text) {
        $('#globalAlert').removeClass('alert-success alert-danger alert-info').addClass('alert-' + type).text(text).show();
        setTimeout(function () { $('#globalAlert').fadeOut(); }, 4000);
    }
};

angular.module('clinicDesk', ['ngRoute'])
    .config(['$routeProvider', function ($routeProvider) {
        $routeProvider
            .when('/clients', { templateUrl: 'Scripts/app/views/clients.html', controller: 'ClientsController' })
            .when('/clients/new', { templateUrl: 'Scripts/app/views/client-edit.html', controller: 'ClientEditController' })
            .when('/clients/:id', { templateUrl: 'Scripts/app/views/client-edit.html', controller: 'ClientEditController' })
            .when('/appointments', { templateUrl: 'Scripts/app/views/appointments.html', controller: 'AppointmentsController', reloadOnSearch: false })
            .otherwise({ redirectTo: '/clients' });
    }]);
