// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
// Known problem #8: the booking modal is opened and closed with jQuery from inside the controller.
angular.module('clinicDesk').controller('AppointmentsController', ['$scope', '$rootScope', '$location', 'appointmentService', 'clientService',
    function ($scope, $rootScope, $location, appointmentService, clientService) {
        $scope.doctors = ClinicDesk.doctors;
        $scope.times = ClinicDesk.times;
        $scope.date = $location.search().date || ClinicDesk.today();
        $scope.appointments = [];
        $scope.clients = [];
        $scope.booking = {};
        $scope.bookingError = '';

        $scope.load = function () {
            $location.search('date', $scope.date);
            appointmentService.forDay($scope.date).then(function (res) {
                $scope.appointments = res.data;
                $scope.bookedCount = res.data.filter(function (a) { return a.Status === 'Booked'; }).length;
            });
        };

        $scope.time = function (s) { return s.substr(11, 5); };

        $scope.openBooking = function () {
            $scope.bookingError = '';
            $scope.booking = { ClientId: '', Doctor: ClinicDesk.doctors[0], Time: '09:00', DurationMinutes: '30', Reason: '' };
            clientService.list().then(function (res) { $scope.clients = res.data; });
            $('#bookModal').modal('show');
        };

        $scope.book = function () {
            var payload = {
                ClientId: parseInt($scope.booking.ClientId, 10),
                Doctor: $scope.booking.Doctor,
                Start: $scope.date + 'T' + $scope.booking.Time + ':00',
                DurationMinutes: parseInt($scope.booking.DurationMinutes, 10),
                Reason: $scope.booking.Reason
            };
            appointmentService.book(payload).then(function () {
                $('#bookModal').modal('hide');
                ClinicDesk.showAlert('success', 'Appointment booked.');
                $rootScope.$broadcast('appointments:changed');
                $scope.load();
            }, function (err) {
                $scope.bookingError = (err.data && err.data.Message) || 'Booking failed.';
            });
        };

        $scope.cancel = function (a) {
            if (!window.confirm('Cancel the appointment for ' + a.ClientName + '?')) return;
            appointmentService.cancel(a.Id).then(function () {
                ClinicDesk.showAlert('info', 'Appointment cancelled.');
                $scope.load();
            });
        };

        $scope.load();
    }]);
